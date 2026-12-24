/* SPDX-License-Identifier: GPL-2.0-only
 * The Electribe 2 Sampler around the CPU, as far as its firmware needs it: interrupt controller, GPIO, SPI display and flash, the
 * panel's UART, timers, SD card, and a DSP that only nods. A port of machine.py and sdcard.py of BLECHTRIBE's emulator (Kuhler Buhler). */
#include "cpu.h"
#define API(name) __attribute__((export_name(#name))) name
#ifdef __wasm__
#define HOST(name) __attribute__((import_module("host"), import_name(#name)))
#else
#define HOST(name)
#endif
HOST(card_read) void card_read(u32 lba, u8 *to);
HOST(card_write) void card_write(u32 lba, const u8 *from);

#define AINTC 0xFFFEE000u
#define GPIO 0x01E26000u
#define MMC 0x01C40000u
#define SPI0 0x01C41000u
#define SPI1 0x01F0E000u
#define CFGCHIP2 0x01C14184u
#define FLASH_SIZE 0x1000000u
#define FIRMWARE_AT 0x20000u
#define NONE 0x80000000u
#define NS 5.0                           /* one instruction */
#define SLICE 20000
#define INF 1e18
#define WORDS_LOOP 0x14858u               /* the same in every 2.02 build; compared with what stands there before it is used */

u8 ram[RAM_SIZE] __attribute__((aligned(16)));
static u8 flash[FLASH_SIZE], low[0x1000], shared[0x20000], high[0x10000];
static u32 sys[0x100000], aintc[0x800], dspr[0x4000], ext[5][0x4000], l2[0x40000];
u32 trap_op;
static u32 at_assert, at_flash_read, at_upload, at_tx_full, at_words, op_assert, op_flash_read, op_upload, op_tx_full, op_words;

static double now, deadline; static int poll_stop, tx_idle, tx_waiting;
static u32 raw[4], enabled[4], nest; static u8 cmr[128];
static u8 fb[8][128], leds[256]; static int lcd_page, lcd_col, lcd_reverse, lcd_on, frames, powered, want_power, adapter;
static u64 held; static u32 inputs_set[8], inputs_clear[8], pairs[8], handshake;
static struct { char file[80]; u32 line; int hit; } failed;
static u32 card_sectors;

typedef struct { u32 base; int ev, thre; double byte, busy, arrive; u8 rx[4096], wire[4096]; u32 rh, rt, wh, wt; } Uart;
static Uart uarts[3] = { { 0x01C42000, 25, 0, .byte = 86800 }, { 0x01D0C000, 53, 0, .byte = 320000 }, { 0x01D0D000, 61, 0, .byte = 86800 } };
typedef struct { u8 wire[4]; int n, full; u8 buf; } Spi;
static Spi spi0, spi1;
typedef struct { u32 base; double hz; int ev; s64 last; } Timer;
static Timer timers[4] = { { 0x01C20000, 24e6, 21, -1 }, { 0x01C21000, 24e6, 23, -1 }, { 0x01F0C000, 150e6, 68, -1 }, { 0x01F0D000, 150e6, 96, -1 } };

static u32 *slot(u32 a) {
  if (a - 0x01C00000u < 0x400000u) return &sys[(a - 0x01C00000u) >> 2];
  if (a - AINTC < 0x2000u) return &aintc[(a - AINTC) >> 2];
  if (a - 0x60000000u < 0x10000u) return &dspr[(a - 0x60000000u) >> 2];
  if (a - 0x62000000u < 0x10000u) return &ext[0][(a & 0xFFFF) >> 2];
  if (a - 0x64000000u < 0x10000u) return &ext[1][(a & 0xFFFF) >> 2];
  if (a - 0x66000000u < 0x10000u) return &ext[2][(a & 0xFFFF) >> 2];
  if (a - 0x68000000u < 0x8000u) return &ext[3][(a & 0xFFFF) >> 2];
  if (a - 0xB0000000u < 0x8000u) return &ext[4][(a & 0xFFFF) >> 2];
  if (a - 0x11800000u < 0x100000u) return &l2[(a - 0x11800000u) >> 2];
  return 0;
}
static u32 reg(u32 a) { u32 *p = slot(a); return p ? *p : 0; }
static void setbit(u32 *w, u32 i, int on) { if (on) w[i >> 5] |= 1u << (i & 31); else w[i >> 5] &= ~(1u << (i & 31)); }

/* ---- flash ---- */
static struct { int selected, cmd, n, wel, programmed; u32 addr; double busy; } fl;
static int flash_dirty;
static void flash_erase(u32 size, double ns) { u32 s = fl.addr & ~(size - 1); for (u32 i = 0; i < size; i++) flash[(s + i) % FLASH_SIZE] = 0xFF; flash_dirty++; fl.wel = 0; fl.busy = now + ns; }
static void flash_select(int on) { if (!on && fl.programmed) { fl.busy = now + 700000; fl.wel = 0; } fl.selected = on; fl.cmd = -2; fl.n = 0; fl.programmed = 0; }
static u8 flash_byte(u8 b) {
  int busy = now < fl.busy;
  if (fl.cmd == -2) { fl.cmd = b; if (busy && b != 5) { fl.cmd = -1; return 0xFF; } if (b == 6) fl.wel = 1; if (b == 4) fl.wel = 0; return 0xFF; }
  int n = ++fl.n, c = fl.cmd;
  if (c == -1) return 0xFF;
  if (c == 5) return (fl.wel ? 2 : 0) | (busy ? 1 : 0);
  if (c == 0x9F) return n == 1 ? 0x01 : n == 2 ? 0x20 : 0x18;
  if (n <= 3) {
    fl.addr = (n == 1 ? 0 : fl.addr << 8) | b;
    if (n == 3 && fl.wel) { if (c == 0x20) flash_erase(0x1000, 45e6); if (c == 0x52) flash_erase(0x8000, 150e6); if (c == 0xD8) flash_erase(0x10000, 200e6); }
    return 0xFF;
  }
  if (c == 3) { u8 v = flash[fl.addr % FLASH_SIZE]; fl.addr = (fl.addr + 1) % FLASH_SIZE; return v; }
  if (c == 2 && fl.wel) { flash[fl.addr % FLASH_SIZE] &= b; flash_dirty++; fl.programmed = 1; fl.addr = (fl.addr & ~255u) | ((fl.addr + 1) & 255); }
  return 0xFF;
}

/* ---- SD card (SDHC) and its controller ---- */
enum { DATDNE = 1, BSYDNE = 2, RSPDNE = 4, TOUTRD = 8, TOUTRS = 16, DXRDY = 0x200, DRRDY = 0x400 };
static struct { u32 st0, rsp[4], im, arg, lba, left; u8 rx[512], tx[1024]; u32 rn, rp, tn; int writing, chunk; } mm;
static struct { int state, app, acmd41; } sd;
static u8 crc7(const u8 *d, int n) { u32 c = 0; while (n--) { for (int i = 7; i >= 0; i--) { u32 t = c >> 6 & 1; c = c << 1 & 0x7F; if (t ^ (*d >> i & 1)) c ^= 9; } d++; } return (u8)c; }
static u32 mmc_blen(void) { u32 v = reg(MMC + 0x1C); return v && v <= 512 ? v : 512; }
static void mmc_load(u32 lba) { mm.lba = lba; card_read(lba, mm.rx); mm.rn = 512; mm.rp = 0; mm.chunk = 1; }
static int mmc_irq(void) { if (!card_sectors) return 0; u32 p = mm.st0; if (mm.chunk && mm.rp < mm.rn) p |= DRRDY; if (mm.chunk && mm.writing) p |= DXRDY; return (p & reg(MMC + 0x10)) != 0; }
static u32 mmc_read(u32 off, int size) {
  if (off == 8) { u32 v = mm.st0; if (mm.rp < mm.rn) v |= DRRDY; if (mm.writing && mm.tn < mmc_blen()) v |= DXRDY; mm.st0 = 0; return v; }
  if (off == 0x0C || off == 0x48) return 0;
  if (off == 0x28) {
    if (mm.rp >= mm.rn) return 0;
    u32 v = 0, n = size >= 4 ? 4 : (u32)size; for (u32 i = 0; i < n && mm.rp < mm.rn; i++) v |= (u32)mm.rx[mm.rp++] << (8 * i);
    if ((mm.rn - mm.rp) % 64 == 0) mm.chunk = 1;
    if (mm.rp >= mm.rn) { if (mm.left > 1) { mm.left--; mmc_load(mm.lba + 1); } else { mm.left = 0; mm.st0 |= DATDNE; } }
    return v;
  }
  if (off >= 0x38 && off <= 0x44) return mm.rsp[(off - 0x38) >> 2];
  return reg(MMC + (off & ~3u));
}
static u32 sd_status(void) { return (u32)sd.state << 9 | 0x100 | (sd.app ? 0x20 : 0); }
static void rsp_long(u8 *b) { b[15] = (u8)(crc7(b, 15) << 1 | 1); for (int i = 0; i < 4; i++) mm.rsp[i] = (u32)b[15 - i * 4] | (u32)b[14 - i * 4] << 8 | (u32)b[13 - i * 4] << 16 | (u32)b[12 - i * 4] << 24; }
static void mmc_command(u32 word) {
  u32 i = word & 63, fmt = word >> 9 & 3, arg = reg(MMC + 0x34), v = 0; int app = sd.app, kind = 1;   /* 0 no answer, 1 short, 2 long, 3 timeout, 4 read, 5 write */
  if (!card_sectors) { mm.st0 |= fmt ? TOUTRS : RSPDNE; return; }
  sd.app = 0;
  static const u8 cid[16] = { 3, 'S', 'D', 'E', 'M', 'U', 'S', 'D', 0x10, 0x12, 0x34, 0x56, 0x78, 1, 0x5A, 0 };
  u8 b[16];
  if (i == 0) { sd.state = 0; sd.acmd41 = 0; kind = 0; }
  else if (i == 8) v = arg & 0xFFF;
  else if (i == 55) { sd.app = 1; v = sd_status() | 0x20; }
  else if (app && i == 41) { if (++sd.acmd41 >= 2) sd.state = 1; v = 0x40FF8000u | (sd.acmd41 >= 2 ? 0x80000000u : 0); }
  else if (app && i == 6) v = sd_status();
  else if (i == 2 || i == 10) { if (i == 2) sd.state = 2; for (int k = 0; k < 16; k++) b[k] = cid[k]; rsp_long(b); kind = 2; }
  else if (i == 3) { sd.state = 3; v = 0x12340000u | sd_status(); }
  else if (i == 9) { static const u8 h[16] = { 0x40, 0x0E, 0, 0x32, 0x5B, 0x59, 0, 0, 0, 0, 0x7F, 0x80, 0x0A, 0x40, 0, 0 }; for (int k = 0; k < 16; k++) b[k] = h[k]; u32 c = card_sectors / 1024 - 1; b[7] = c >> 16 & 63; b[8] = (u8)(c >> 8); b[9] = (u8)c; rsp_long(b); kind = 2; }
  else if (i == 7) { sd.state = arg >> 16 == 0x1234 ? 4 : 3; v = sd_status(); }
  else if (i == 12) { sd.state = 4; v = sd_status(); mm.rn = mm.rp = mm.tn = 0; mm.writing = 0; mm.left = 0; mm.chunk = 0; }
  else if (i == 16) v = sd_status();
  else if ((i == 17 || i == 18 || i == 24 || i == 25) && arg < card_sectors) kind = i < 20 ? 4 : 5;
  else kind = 3;
  if (kind == 3) { mm.st0 |= fmt ? TOUTRS : RSPDNE; return; }
  if (kind == 0) { for (int k = 0; k < 4; k++) mm.rsp[k] = 0; mm.st0 |= RSPDNE; return; }
  if (kind == 2) { mm.st0 |= RSPDNE; return; }
  if (kind >= 4) v = sd_status();
  mm.rsp[0] = mm.rsp[1] = mm.rsp[2] = 0; mm.rsp[3] = v;
  mm.st0 |= RSPDNE;
  if (kind == 1) { if (word >> 8 & 1) mm.st0 |= BSYDNE; return; }
  u32 many = reg(MMC + 0x20); mm.left = i == 18 || i == 25 ? (many ? many : 1) : 1;
  if (kind == 4) { sd.state = 5; mmc_load(arg); } else { mm.tn = 0; mm.lba = arg; mm.writing = mm.chunk = 1; }
}
static void mmc_write(u32 off, u32 v, int size) {
  if (off == 0x2C) {
    for (int i = 0; i < (size >= 4 ? 4 : size); i++) if (mm.tn < sizeof mm.tx) mm.tx[mm.tn++] = (u8)(v >> (8 * i));
    if (mm.tn % 64 == 0) mm.chunk = 1;
    if (mm.writing && mm.tn >= 512) { if (mm.lba < card_sectors) card_write(mm.lba, mm.tx); mm.tn = 0; mm.lba++; if (--mm.left == 0) { mm.writing = 0; mm.st0 |= DATDNE; } }
    return;
  }
  sys[(MMC + off - 0x01C00000u) >> 2] = v;
  if (off == 0x30) mmc_command(v);
}

/* ---- interrupts and timers ---- */
static u32 highest(int fiq) {
  u32 best = NONE, prio = 999;
  for (int w = 0; w < 4; w++) for (u32 l = raw[w] & enabled[w]; l; l &= l - 1) {
    u32 i = (u32)(w * 32 + __builtin_ctz(l)), c = cmr[i];
    if ((c < 2) != fiq || (!fiq && c >= nest)) continue;
    if (c < prio) { prio = c; best = i; }
  }
  return best;
}
static double period(Timer *t) { return (reg(t->base + 0x44) & 1) && (reg(t->base + 0x20) >> 6 & 3) == 2 ? ((double)reg(t->base + 0x18) + 1) / t->hz * 1e9 : 0; }
static u32 timer_count(Timer *t, int upper) {
  u32 g = reg(t->base + 0x24), c = reg(t->base + 0x20), mode = (g >> 2 & 3) == 2 || !(g >> upper & 1) ? 0 : c >> (upper ? 22 : 6) & 3, prd = reg(t->base + (upper ? 0x1C : 0x18));
  if (!prd) prd = 0xFFFFFFFFu; if (!mode) return 0;
  u64 n = (u64)(now * t->hz / 1e9); return (u32)(mode == 2 ? n % ((u64)prd + 1) : n < prd ? n : prd);
}
static void poll_time(void) { now += 200; if (now >= deadline) { poll_stop = 1; cpu.stop = 1; } }
static double next_event(void) {
  double at = INF;
  for (int i = 0; i < 4; i++) { double p = period(&timers[i]); if (p > 0) { double e = ((double)(u64)(now / p) + 1) * p; if (e < at) at = e; } }
  for (int i = 0; i < 3; i++) { Uart *u = &uarts[i]; if (u->busy && u->busy < at) at = u->busy; if (u->wh != u->wt && u->arrive < at) at = u->arrive; }
  if (mmc_irq()) { double e = ((double)(u64)(now / 100000) + 1) * 100000; if (e < at) at = e; }
  return at;
}

/* ---- panel ---- */
static void wire(int u, const u8 *d, int n) { while (n--) { uarts[u].wire[uarts[u].wt++ & 4095] = *d++; } }
static void panel_message(const u8 *m) {
  if (m[0] == 0x80) { u8 r[5] = { 0x80, 0, 0, 0, 0x96 }; wire(0, r, 5); want_power = 1; }
  else if (m[0] == 0x91) { u8 r[10] = { 0x91, (u8)(held >> 24), (u8)(held >> 16), (u8)(held >> 8), (u8)held, 0x92, (u8)(held >> 56), (u8)(held >> 48), (u8)(held >> 40), (u8)(held >> 32) }; wire(0, r, 10); }
  else if (m[0] == 0x90) { u8 r[10] = { 0xA0, 0x47, 0x45, 0x4C, 0x55, 0xA1, 0, 0, 0, 0 }; wire(0, r, 10); }
  else if (m[0] == 0) leds[m[1]] = m[2];
  if (want_power && m[0] != 0x80) { u8 r[5] = { 7, (u8)adapter, 0, 0, 0 }; want_power = 0; wire(0, r, 5); }
}

/* ---- the display light: each colour's share of on-time over its last period ---- */
static struct { int level, seen; double since, rise, lit, duty; } light[3];
static void light_write(u32 w) {
  for (int i = 0; i < 3; i++) {
    int l = w >> (3 + i) & 1; if (l == light[i].level) continue;
    if (light[i].level) light[i].lit += now - light[i].since;
    if (l) { if (light[i].seen) light[i].duty = light[i].lit / (now - light[i].rise); light[i].rise = now; light[i].lit = 0; light[i].seen = 1; }
    light[i].level = l; light[i].since = now;
  }
}

static u32 gpio_read(u32 off) {
  if (off < 0x10) return reg(GPIO + off);
  u32 p = (off - 0x10) / 0x28, r = (off - 0x10) % 0x28, w = pairs[p & 7];
  if (r == 4) return w;
  if (r == 0x10) { w = (w | inputs_set[p & 7]) & ~inputs_clear[p & 7]; if (p == 2) w &= ~1u; if (p == 3) { handshake ^= 2; w = (w & ~2u) | handshake; } return w; }
  return reg(GPIO + off);
}
static void gpio_write(u32 off, u32 v) {
  if (off < 0x10) return;
  u32 p = ((off - 0x10) / 0x28) & 7, r = (off - 0x10) % 0x28, old = pairs[p], w = r == 4 ? v : r == 8 ? old | v : r == 0xC ? old & ~v : old;
  pairs[p] = w;
  if (p == 3 && (old ^ w) & 0x38) light_write(w);
  if (p == 1 && (old ^ w) & 0x4000) flash_select(!(w & 0x4000));
  if (p == 3 && (old & ~w) & (1u << 27)) { powered = 0; cpu.stop = 1; for (int i = 0; i < 1024; i++) fb[0][i] = 0; for (int i = 0; i < 256; i++) leds[i] = 0; light_write(0); for (int i = 0; i < 3; i++) light[i].duty = 0; }
}
static void lcd(u8 b) {
  if (pairs[4] & 2) { if (lcd_col < 128) fb[lcd_page][lcd_col] = b; lcd_col++; }
  else if (b >= 0xB0 && b <= 0xB7) { lcd_page = b - 0xB0; if (!lcd_page) frames++; }
  else if (b >= 0x10 && b <= 0x1F) lcd_col = (lcd_col & 15) | (b & 15) << 4;
  else if (b <= 15) lcd_col = (lcd_col & 0xF0) | b;
  else if (b == 0xA6 || b == 0xA7) lcd_reverse = b == 0xA7;
  else if (b == 0xAE || b == 0xAF) lcd_on = b == 0xAF;
}
static void spi_settle(Spi *s) { if (s->n) { s->buf = s->wire[0]; s->full = 1; s->wire[0] = s->wire[1]; s->wire[1] = s->wire[2]; s->n--; } }

/* ---- the DSP's side of the host port. Nothing of the DSP's program runs here: what the CPU tells it is turned into events for a
 * sound engine outside (after dsp_model.py): time, kind and four numbers each. */
enum { OFF, GATE, NOTE, BEND, FILTER, PART, EDIT, LOAD, FX, TEMPO };
#define EVENTS 4096
#define SDRAM 0x2000000u
static u8 sdram[SDRAM]; static int uploads;     /* the DSP's sample memory: PCM the firmware loads there */
static double events[EVENTS][6]; static u32 event_n;
static u32 params[0x5000]; static u8 voice_part[24]; static u32 peak[2];
static u32 ctl[7], xaddr, xcount, xn; static int ctl_n, xcmd; static u16 xw[64];
static void tell(int kind, double a, double b, double c, double d) { double *e = events[event_n++ % EVENTS]; e[0] = now / 1e6; e[1] = kind; e[2] = a; e[3] = b; e[4] = c; e[5] = d; }
#define VOICE 0x43AB
#define PART_ON 0x2C2
static double semis(u32 v) { return (double)(s16)(v >> 16) / 256; }
static void dsp_param(u32 p, u32 v) {
  if (p >= 0x5000) return;
  u32 was = params[p]; params[p] = v;
  if (p == 0x4C3D || p == 0x4C3E) { peak[p - 0x4C3D] = v; return; }      /* the CPU takes the output's peak and sets it back */
  if (p >= VOICE && p < VOICE + 24 * 0x1A) {
    u32 n = (p - VOICE) / 0x1A, k = (p - VOICE) % 0x1A;
    if (k == 0) { if (v) tell(GATE, n, voice_part[n], (double)(s32)params[p + 0x15] / 2147483648.0, semis(params[p + 1])); else if (was) tell(OFF, n, 0, 0, 0); }
    else if (k == 1 && v != was) tell(NOTE, n, semis(v), 0, 0);
    else if (k == 2 && v != was) tell(BEND, n, semis(v), 0, 0);
  } else if (p >= PART_ON && p < PART_ON + 16 * 0x6D) {
    u32 n = (p - PART_ON) / 0x6D, k = (p - PART_ON) % 0x6D;
    if ((k == 0x23 || k == 0x5C || k == 0x5F || k == 0x60 || k == 0x63) && v != was) tell(PART, n, k, (double)(s32)v / 2147483648.0, (double)(s32)params[p - 1] / 2147483648.0);
  }
}
static void dsp_message(const u16 *w, u32 len) {
  if (len < 3 || w[0] != 0x106) return;
  const u16 *d = w + 2; u32 cmd = w[1], l = len - 2, n = d[0] + 1u;
#define HI(i) ((u32)d[i] << 16)
#define FULL(i) (HI(i) | d[(i) + 1])
  if (cmd == 0) for (u32 i = 0; i < n && 2 + 2 * i < l; i++) dsp_param(d[1 + 2 * i], HI(2 + 2 * i));
  else if (cmd == 1) for (u32 i = 0; i < n && 3 + 3 * i < l; i++) dsp_param(d[1 + 3 * i], FULL(2 + 3 * i));
  else if (cmd == 2) for (u32 i = 0; i < n && 2 + i < l; i++) dsp_param(d[1] + i, HI(2 + i));
  else if (cmd == 0x31) { for (u32 i = 0; i < n && 3 + 2 * i < l; i++) dsp_param(d[1] + i, FULL(2 + 2 * i)); }
  else if (cmd == 9) {
    u32 from = d[0], to = d[1], v = (to - VOICE) / 0x1A, p = (from - 0x18) / 0x1A;
    if (from + 0x1A > 0x5000 || to + 0x1A > 0x5000) return;
    if (to >= VOICE && v < 24 && p < 16) voice_part[v] = (u8)p;
    for (u32 i = 0; i < 0x1A; i++) params[to + i] = params[from + i];
  }
  else if (cmd == 0x16) for (u32 i = 0; i < n && 3 + 3 * i < l; i++) { dsp_param(d[1 + 3 * i], HI(2 + 3 * i)); dsp_param(d[1 + 3 * i] + 1u, HI(3 + 3 * i)); }
  else if (cmd == 0x2B) dsp_param(d[0], HI(1));
  else if (cmd == 0x2C) dsp_param(d[1], HI(2));
  else if (cmd == 0x2D) { u32 v = (d[0] - VOICE) / 0x1A; if (d[0] >= VOICE && v < 24) tell(EDIT, v, d[1] / 32766.0, 0, 0); }
  else if (cmd == 0x30 && l > 6) { u32 p = (d[1] - PART_ON) / 0x6D; if (d[1] >= PART_ON && p < 16) tell(FILTER, p, (double)(s32)FULL(2) / 2147483648.0, (double)(s32)FULL(4) / 2147483648.0, (double)(s32)FULL(6) / 2147483648.0); }
  else if (cmd == 0x26) for (u32 i = 0; i < n && 2 + 2 * i < l; i++) { dsp_param(d[1 + 2 * i], 0); dsp_param(d[2 + 2 * i], 0); }
}
static void dsp_fifo(const u16 *w, u32 len) {
  static u32 staged[32], unit; static u8 link[64];
  for (u32 i = 0; i + 1 < len; i += 2) {
    u32 v = w[i], ch = w[i + 1] >> 6 & 63, code = w[i + 1] & 63;
    if (ch == 62) return;
    if (code == 0x20) tell(TEMPO, ch, v / 100.0, 0, 0);
    else if (ch == 0x28) {
      if (code < 0x1A) staged[code] = v; else if (code == 0x38) unit = v;
      else if (code == 0x39 && v < 62) { int two = unit >> 7 & 1; link[v] = (u8)two; for (u32 f = v; f <= v + (two ? 2 : 0); f += 2) { tell(LOAD, f, unit & 127, 0, 0); for (u32 k = 0; k < 0x1A; k++) tell(FX, f, k, staged[k], 0); } for (u32 k = 0; k < 0x1A; k++) staged[k] = 0; }
    } else if (ch < 33) for (u32 f = ch; f <= ch + (link[ch] ? 2 : 0); f += 2) tell(FX, f, code, v, 0);
  }
}
static void dsp_flush(void) {  if (xcmd == 0xAB && xn) { if (xaddr == 0xFF900A34u) dsp_message(xw, xn); else if (xaddr == 0xFF900018u || xaddr == 0xFF900098u) dsp_fifo(xw, xn); } xn = 0; xcmd = 0; }
static void dsp_control(u32 v) {
  if (!ctl_n && v == 0x2C) return;
  ctl[ctl_n++] = v; if (ctl_n < 7) return;
  ctl_n = 0; dsp_flush(); xcmd = (int)ctl[0]; xaddr = ctl[2] << 16 | ctl[1]; xcount = ctl[3];
}
static void dsp_write(u32 v) {
  if (xcmd != 0xAB) return;
  if (xaddr < SDRAM) { u32 a = xaddr + 2 * xn; if (xn < xcount && a + 1 < SDRAM) { *(u16 *)(sdram + (a & ~1u)) = (u16)v; if (++xn >= xcount) { uploads++; xn = 0; xcmd = 0; } } return; }
  if (xn < 64) xw[xn] = (u16)v; if (++xn >= xcount) { if (xn > 64) xn = 64; dsp_flush(); } }
static u32 dsp_read(void) { if (xcmd != 0xA9 || xn >= xcount) return 0; u32 a = xaddr + 2 * xn++, k = a - 0xFF9030F4u; if (a + 1 < SDRAM) return *(u16 *)(sdram + (a & ~1u)); if (k >= 8) return 0; u32 v = peak[k >> 2]; return k & 2 ? v >> 16 : v & 0xFFFF; }

u32 bus_read(u32 a, int size) {
  if (a < 0x1000) return *(u32 *)(low + (a & ~3u)) >> ((a & 3) * 8);
  if (a - 0x80000000u < 0x20000u) return *(u32 *)(shared + ((a - 0x80000000u) & ~3u)) >> ((a & 3) * 8);
  if (a >= 0xFFFF0000u) return *(u32 *)(high + (a & 0xFFFC)) >> ((a & 3) * 8);
  u32 pg = a & ~0xFFFu;
  if (pg == 0x01C20000u || pg == 0x01C21000u || pg == 0x01F0C000u || pg == 0x01F0D000u) { u32 o = a & 0xFFF; if (o == 0x10 || o == 0x14) { Timer *t = &timers[pg == 0x01C20000u ? 0 : pg == 0x01C21000u ? 1 : pg == 0x01F0C000u ? 2 : 3]; poll_time(); return timer_count(t, o == 0x14); } }
  if (a - MMC < 0x100u) return mmc_read(a - MMC, size);
  if (a == 0x60000002u) return 0x85;
  if (a == 0x60000000u) return dsp_read();
  if (a - SPI0 < 0x100u || a - SPI1 < 0x100u) {
    Spi *s = a - SPI0 < 0x100u ? &spi0 : &spi1; u32 o = a & 0xFF;
    if (o == 0x40) { spi_settle(s); if (s->full) { s->full = 0; return s->buf; } return s->buf | 0x80000000u; }
    if (o == 0x10) { spi_settle(s); return 0x200 | (s->full ? 0x100 : 0); }
  }
  for (int i = 0; i < 3; i++) if (a - uarts[i].base < 0x100u) {
    Uart *u = &uarts[i]; u32 o = a & 0xFF, ier = reg(u->base + 4), fifo = reg(u->base + 8) & 1 ? 0xC0 : 0; int has = u->rh != u->rt;
    if (o == 0) return has ? u->rx[u->rh++ & 4095] : 0;
    if (o == 0x14) return (u->busy ? 0 : 0x60) | (has ? 1 : 0);
    if (o == 8) { if (ier & 1 && has) return fifo | 4; if (ier & 2 && u->thre) { u->thre = 0; return fifo | 2; } return fifo | 1; }
  }
  if (a - GPIO < 0x100u) return gpio_read(a - GPIO);
  if (a == 0x01E00004u) return reg(a) & ~1u;
  if (a == CFGCHIP2) return reg(a) | 0x20000;
  if (a == 0x01E00460u) return reg(a) | ((reg(CFGCHIP2) >> 13 & 3) == 2 ? 1 : 0);
  if (a == AINTC + 0x900 || a == AINTC + 0x904) return highest(a == AINTC + 0x900);
  if (a == AINTC + 0x1C) return nest;
  return reg(a) >> ((a & 3) * 8);
}

void bus_write(u32 a, u32 v, int size) {
  u8 *m = a < 0x1000 ? low + a : a - 0x80000000u < 0x20000u ? shared + (a - 0x80000000u) : a >= 0xFFFF0000u ? high + (a & 0xFFFF) : 0;
  if (m) { for (int i = 0; i < size; i++) m[i] = (u8)(v >> (8 * i)); return; }
  if (a - MMC < 0x100u) { mmc_write(a - MMC, v, size); return; }
  if (a == 0x60000002u) { dsp_control(v & 0xFFFF); return; }
  if (a == 0x60000000u) { dsp_write(v & 0xFFFF); return; }
  if ((a - SPI0 < 0x100u || a - SPI1 < 0x100u) && ((a & 0xFF) == 0x38 || (a & 0xFF) == 0x3C)) {
    int one = a - SPI1 < 0x100u; Spi *s = one ? &spi1 : &spi0; if (!one) lcd((u8)v);
    if (s->n >= 2) spi_settle(s); s->wire[s->n++] = one && fl.selected ? flash_byte((u8)v) : 0; return;
  }
  for (int i = 0; i < 3; i++) if (a - uarts[i].base < 0x100u) {
    Uart *u = &uarts[i]; u32 o = a & 0xFF; static u8 msg[5]; static int n;
    if (o == 0) { u->thre = 0; u->busy = now + u->byte; if (u->busy < deadline) deadline = u->busy; if (!i) { msg[n++] = (u8)v; if (n == 5) { n = 0; panel_message(msg); } } return; }
    if (o == 4 && v & 2 && !(reg(a) & 2) && !u->busy) u->thre = 1;
  }
  if (a - GPIO < 0x100u) { sys[(a - 0x01C00000u) >> 2] = v; gpio_write(a - GPIO, v); return; }
  if (a - AINTC < 0x2000u) {
    u32 o = a - AINTC;
    if (o == 0x20) setbit(raw, v & 127, 1); else if (o == 0x24) setbit(raw, v & 127, 0); else if (o == 0x28) setbit(enabled, v & 127, 1); else if (o == 0x2C) setbit(enabled, v & 127, 0);
    else if (o == 0x1C) nest = v & 0x1FF;
    else if (o - 0x200 < 16) raw[(o - 0x200) >> 2] |= v; else if (o - 0x280 < 16) raw[(o - 0x280) >> 2] &= ~v; else if (o - 0x300 < 16) enabled[(o - 0x300) >> 2] |= v; else if (o - 0x380 < 16) enabled[(o - 0x380) >> 2] &= ~v;
    else if (o - 0x400 < 0x80) for (int i = 0; i < size; i++) cmr[(o - 0x400 + (u32)i) & 127] = (u8)(v >> (8 * i));
    if (size == 4) aintc[o >> 2] = v; return;
  }
  u32 *p = slot(a); if (!p) return;
  if (size == 4) *p = v; else { u32 s = (a & 3) * 8, k = size == 2 ? 0xFFFFu : 0xFFu; *p = (*p & ~(k << s)) | (v & k) << s; }
}

int trap(u32 pc) {
  if (pc == at_flash_read) {
    u32 from = cpu.r[1], n = cpu.r[2], to = cpu.r[3]; trap_op = op_flash_read; if (from > FLASH_SIZE || n > FLASH_SIZE - from) return 2;
    if (to >= RAM_BASE && to - RAM_BASE <= RAM_SIZE - n) __builtin_memcpy(ram + (to - RAM_BASE), flash + from, n); else for (u32 i = 0; i < n; i++) bus_write(to + i, flash[from + i], 1);
    cpu.r[0] = 1; cpu.r[15] = cpu.r[14]; return 0;
  }
  if (pc == at_words) {                                  /* the driver's loop that hands halfwords to the DSP, a ninth of all the firmware does: at once */
    u32 *f = (u32 *)(ram + (cpu.r[11] - RAM_BASE)); trap_op = op_words;
    if (cpu.r[11] - RAM_BASE < 64 || cpu.r[11] - RAM_BASE >= RAM_SIZE || cpu.r[11] & 3) return 2;
    u32 n = f[-2] >> 16, i = f[-3], from = f[-10] - RAM_BASE, to = f[-6]; if (to != 0x60000000u || from & 1 || i >= n || from >= RAM_SIZE - 2 * n) return 2;
    for (; i < n; i++, from += 2) bus_write(to, *(u16 *)(ram + from), 2);
    f[-3] = n; f[-10] = from + RAM_BASE; return 2;       /* its own test at the end then finds it done */
  }
  if (pc == at_upload) { cpu.r[0] = 1; cpu.r[15] = cpu.r[14]; return 0; }
  if (pc == at_tx_full) { trap_op = op_tx_full; tx_waiting = !tx_waiting; if (tx_waiting) { tx_idle = 1; return 1; } return 2; }
  u32 f = cpu.r[1] - RAM_BASE; failed.hit = 1; failed.line = cpu.r[2]; if (f < RAM_SIZE - 80) for (int i = 0; i < 79; i++) failed.file[i] = (char)ram[f + (u32)i];
  return 1;
}

static void lines(void) {
  for (int i = 0; i < 3; i++) {
    Uart *u = &uarts[i]; u32 ier = reg(u->base + 4);
    if (u->busy && now >= u->busy) { u->thre = 1; u->busy = 0; }
    if (u->wh != u->wt && now >= u->arrive) { u->rx[u->rt++ & 4095] = u->wire[u->wh++ & 4095]; u->arrive = now + u->byte; }
    if ((ier & 1 && u->rh != u->rt) || (ier & 2 && u->thre)) setbit(raw, (u32)u->ev, 1);
  }
  for (int i = 0; i < 4; i++) { double p = period(&timers[i]); if (p <= 0) continue; s64 n = (s64)(now / p); if (timers[i].last >= 0 && n != timers[i].last) setbit(raw, (u32)timers[i].ev, 1); timers[i].last = n; }
  static s64 cell = -1; s64 c = (s64)(now / 100000); if (c != cell) { cell = c; if (mmc_irq()) { setbit(raw, 16, 1); mm.chunk = 0; } }
}
static void irq(void) {
  if (cpu.cpsr & 0x80 || !(reg(AINTC + 0x10) & 1) || !(reg(AINTC + 0x1500) & 2) || highest(0) == NONE) return;
  u32 old = cpu.cpsr, pc = cpu.r[15]; cpu_mode((old & ~0x3Fu) | 0x92); cpu.spsr[2] = old; cpu.r[14] = pc + 4; cpu.r[15] = 0x18;
}

/* ---- what the page calls ---- */
u8 *API(at_ram)(void) { return ram; }
u8 *API(at_flash)(void) { return flash; }
u8 *API(at_sdram)(void) { return sdram; }
int API(sample_writes)(void) { return uploads; }
u8 *API(at_lcd)(void) { return fb[0]; }
u8 *API(at_leds)(void) { return leds; }
double *API(at_events)(void) { return events[0]; }
u32 API(event_count)(void) { return event_n; }
void API(level)(double l, double r) { u32 v = (u32)(l * 2147483000.0); if (v > peak[0]) peak[0] = v; v = (u32)(r * 2147483000.0); if (v > peak[1]) peak[1] = v; }
char *API(at_failed)(void) { return failed.file; }
/* Power on. The payload already lies in RAM, the flash is filled. */
void API(start)(u32 size, u32 a, u32 f, u32 d, u32 t, u32 sectors) {
  __builtin_memcpy(low, ram, 0x1000); __builtin_memcpy(flash + FIRMWARE_AT, ram, size);
  cpu_init(); at_assert = a; at_flash_read = f; at_upload = d; at_tx_full = t;
  u32 *p;
  p = (u32 *)(ram + a - RAM_BASE); op_assert = *p; *p = TRAP; p = (u32 *)(ram + f - RAM_BASE); op_flash_read = *p; *p = TRAP;
  p = (u32 *)(ram + d - RAM_BASE); op_upload = *p; *p = TRAP; p = (u32 *)(ram + t - RAM_BASE); op_tx_full = *p; *p = TRAP;
  p = (u32 *)(ram + WORDS_LOOP); op_words = *p; at_words = 0;
  if (p[0] == 0xE15B20B6u && p[1] == 0xE51B300Cu && p[-9] == 0xE51B3028u && p[3] == 0xCAFFFFF2u) { at_words = WORDS_LOOP + RAM_BASE; *p = TRAP; }
  nest = 0x100; powered = 1; lcd_on = 1; fl.cmd = -2; card_sectors = sectors; adapter = 1;
  inputs_set[3] |= 1u << 31; if (sectors) inputs_clear[2] |= 2; else inputs_set[2] |= 2;
  cpu.cpsr = 0xD3; cpu.r[15] = 0xC0000070;
}
static double worked;                     /* instructions so far */
double API(work)(void) { return worked; }
void API(run)(double ms) {
  double end = now + ms * 1e6;
  while (now < end && !failed.hit && powered) {
    u32 mode = cpu.cpsr & 31; int isr = mode == 0x12; deadline = next_event();
    int masked = cpu.cpsr & 0x80 && ((raw[0] & enabled[0]) | (raw[1] & enabled[1]) | (raw[2] & enabled[2]) | (raw[3] & enabled[3]));
    double left = (deadline - now) / NS; int most = isr || nest < 0x100 || masked ? 256 : SLICE, count = left < most ? (int)left + 1 : most; if (count < 1) count = 1;
    poll_stop = tx_idle = 0; int ran = cpu_run(count); worked += ran;
    if ((cpu.idle || tx_idle) && highest(0) == NONE) { double e = next_event(); if (e > end) e = end; if (e > now) now = e; }
    else if (!poll_stop) now += ran * NS;
    lines(); irq();
  }
}
double API(ms_now)(void) { return now / 1e6; }
int API(state)(void) { return (powered ? 1 : 0) | (failed.hit ? 2 : 0) | (lcd_on ? 4 : 0) | (lcd_reverse ? 8 : 0); }
int API(failed_line)(void) { return (int)failed.line; }
u32 API(undefined)(void) { return cpu.undefined; }
int API(flash_writes)(void) { return flash_dirty; }
void API(panel)(int a, int b, int c, int d, int e) { u8 m[5] = { (u8)a, (u8)b, (u8)c, (u8)d, (u8)e }; if (uarts[0].wt - uarts[0].wh < 3900) wire(0, m, 5); }
void API(hold)(u32 lo, u32 hi) { held = (u64)hi << 32 | lo; }
/* the power key: its pin is low while it is held; on mains power the firmware ignores it, so the plug is taken out first */
void API(power_key)(int down) { if (down) { inputs_set[3] &= ~(1u << 31); inputs_clear[3] |= 1u << 31; } else { inputs_clear[3] &= ~(1u << 31); inputs_set[3] |= 1u << 31; } }
void API(plug)(int in) { u8 m[5] = { 7, (u8)in, 0, 0, 0 }; adapter = in; wire(0, m, 5); }
int API(light_of)(int i) { double d = !light[i].seen || now - light[i].since > 1e8 ? light[i].level : light[i].duty; return (int)(d * 255); }
