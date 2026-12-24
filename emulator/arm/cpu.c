/* SPDX-License-Identifier: GPL-2.0-only */
#include "cpu.h"
Cpu cpu;
#define R cpu.r
#define N 0x80000000u
#define Z 0x40000000u
#define C 0x20000000u
#define V 0x10000000u
#define Q 0x08000000u
#define T 0x20u
#define ROR(v, n) (((v) >> ((n) & 31)) | ((v) << ((32 - (n)) & 31)))

static inline u32 rd32(u32 a) { u32 o = a - RAM_BASE; if (o < RAM_SIZE) { u32 v = *(u32 *)(ram + (o & ~3u)); return a & 3 ? ROR(v, (a & 3) * 8) : v; } return bus_read(a, 4); }
static inline u32 rd16(u32 a) { u32 o = a - RAM_BASE; return o < RAM_SIZE ? *(u16 *)(ram + (o & ~1u)) : bus_read(a, 2) & 0xFFFF; }
static inline u32 rd8(u32 a) { u32 o = a - RAM_BASE; return o < RAM_SIZE ? ram[o] : bus_read(a, 1) & 0xFF; }
static inline void wr32(u32 a, u32 v) { u32 o = a - RAM_BASE; if (o < RAM_SIZE) *(u32 *)(ram + (o & ~3u)) = v; else bus_write(a, v, 4); }
static inline void wr16(u32 a, u32 v) { u32 o = a - RAM_BASE; if (o < RAM_SIZE) *(u16 *)(ram + (o & ~1u)) = (u16)v; else bus_write(a, v & 0xFFFF, 2); }
static inline void wr8(u32 a, u32 v) { u32 o = a - RAM_BASE; if (o < RAM_SIZE) ram[o] = (u8)v; else bus_write(a, v & 0xFF, 1); }

static int bank(u32 mode) { switch (mode & 31) { case 0x11: return 1; case 0x12: return 2; case 0x13: return 3; case 0x17: return 4; case 0x1B: return 5; default: return 0; } }
void cpu_mode(u32 next) {
  int a = bank(cpu.cpsr), b = bank(next);
  if (a != b) {
    cpu.bank13[a] = R[13]; cpu.bank14[a] = R[14];
    if (a == 1) for (int i = 0; i < 5; i++) { cpu.fiq[i] = R[8 + i]; R[8 + i] = cpu.usr[i]; }
    if (b == 1) for (int i = 0; i < 5; i++) { cpu.usr[i] = R[8 + i]; R[8 + i] = cpu.fiq[i]; }
    R[13] = cpu.bank13[b]; R[14] = cpu.bank14[b];
  }
  cpu.cpsr = next;
}
static void exception(u32 mode, u32 vector, u32 back) {
  u32 old = cpu.cpsr; cpu_mode((old & ~0x3Fu) | 0x80 | mode); cpu.spsr[bank(mode)] = old; R[14] = back; R[15] = vector;
}
static int cond(u32 c, u32 f) {
  switch (c) {
    case 0: return (f & Z) != 0; case 1: return !(f & Z); case 2: return (f & C) != 0; case 3: return !(f & C);
    case 4: return (f & N) != 0; case 5: return !(f & N); case 6: return (f & V) != 0; case 7: return !(f & V);
    case 8: return (f & C) && !(f & Z); case 9: return !(f & C) || (f & Z); case 10: return !(f & N) == !(f & V); case 11: return !(f & N) != !(f & V);
    case 12: return !(f & Z) && !(f & N) == !(f & V); case 13: return (f & Z) || !(f & N) != !(f & V); default: return 1;
  }
}
static inline void nz(u32 v) { cpu.cpsr = (cpu.cpsr & ~(N | Z)) | (v & N) | (v ? 0 : Z); }
static inline u32 add(u32 a, u32 b, u32 c, int s) {
  u64 r = (u64)a + b + c; u32 v = (u32)r;
  if (s) cpu.cpsr = (cpu.cpsr & ~(N | Z | C | V)) | (v & N) | (v ? 0 : Z) | (r >> 32 ? C : 0) | ((~(a ^ b) & (a ^ v)) >> 31 ? V : 0);
  return v;
}
/* the barrel shifter; carry comes in and goes out through *c */
static inline u32 shift(u32 v, int type, u32 n, int byreg, u32 *c) {
  if (byreg) {
    n &= 255; if (!n) return v;
    switch (type) {
      case 0: if (n < 32) { *c = v >> (32 - n) & 1; return v << n; } *c = n == 32 ? v & 1 : 0; return 0;
      case 1: if (n < 32) { *c = v >> (n - 1) & 1; return v >> n; } *c = n == 32 ? v >> 31 : 0; return 0;
      case 2: if (n < 32) { *c = v >> (n - 1) & 1; return (u32)((s32)v >> n); } *c = v >> 31; return (u32)((s32)v >> 31);
      default: n &= 31; if (!n) { *c = v >> 31; return v; } *c = v >> (n - 1) & 1; return ROR(v, n);
    }
  }
  switch (type) {
    case 0: if (!n) return v; *c = v >> (32 - n) & 1; return v << n;
    case 1: if (!n) { *c = v >> 31; return 0; } *c = v >> (n - 1) & 1; return v >> n;
    case 2: if (!n) { *c = v >> 31; return (u32)((s32)v >> 31); } *c = v >> (n - 1) & 1; return (u32)((s32)v >> n);
    default: if (!n) { u32 o = *c; *c = v & 1; return o << 31 | v >> 1; } *c = v >> (n - 1) & 1; return ROR(v, n);
  }
}
static void branch(u32 a) { if (a & 1) { cpu.cpsr |= T; R[15] = a & ~1u; } else { cpu.cpsr &= ~T; R[15] = a & ~3u; } }
static s32 sat(s64 v) { if (v > 0x7FFFFFFFLL) { cpu.cpsr |= Q; return 0x7FFFFFFF; } if (v < -0x80000000LL) { cpu.cpsr |= Q; return (s32)0x80000000u; } return (s32)v; }

static u32 mrc(u32 op) {
  u32 n = op >> 16 & 15, m = op & 15, o2 = op >> 5 & 7;
  if ((op >> 8 & 15) != 15) return 0;
  if (n == 0) return o2 == 1 ? 0x1D152152 : 0x41069265;
  if (n == 7 && m == 10 && o2 == 3) return Z;           /* test and clean: nothing dirty, ends the loop */
  if (n == 7 && m == 14 && o2 == 3) return Z;
  return cpu.cp15[n];
}
static void mcr(u32 op, u32 v) { u32 n = op >> 16 & 15; if ((op >> 8 & 15) != 15) return; if ((op & 0xFFFF0FFFu) == 0xEE070F90u) { cpu.idle = cpu.stop = 1; return; } if (n != 7 && n != 8) cpu.cp15[n] = v; }

/* a register as an operand: r15 reads 8 ahead (12 with a shift by register); R[15] already stands on the next word */
#define RG(i) ((i) == 15 ? R[15] + 4 : R[i])

static void block(u32 op) {
  u32 rn = op >> 16 & 15, list = op & 0xFFFF, base = R[rn], n = 0, load = op >> 20 & 1, up = op >> 23 & 1, pre = op >> 24 & 1, user = op >> 22 & 1;
  for (u32 l = list; l; l &= l - 1) n++;
  u32 a = up ? base + (pre ? 4 : 0) : base - n * 4 + (pre ? 0 : 4), end = up ? base + n * 4 : base - n * 4;
  u32 mode = 0; if (user && !(load && list >> 15)) { mode = cpu.cpsr; cpu_mode((mode & ~31u) | 0x1F); }
  if (load) {
    if (op >> 21 & 1 && !mode) R[rn] = end;
    for (int i = 0; i < 15; i++) if (list >> i & 1) { R[i] = rd32(a & ~3u); a += 4; }
    if (mode) { cpu_mode(mode); if (op >> 21 & 1) R[rn] = end; }
    if (list >> 15) { u32 v = rd32(a & ~3u); if (user) { cpu_mode(cpu.spsr[bank(cpu.cpsr)]); R[15] = v & (cpu.cpsr & T ? ~1u : ~3u); } else branch(v); }
  } else {
    int first = 1;
    for (int i = 0; i < 16; i++) if (list >> i & 1) { u32 v = i == 15 ? R[15] + 8 : (i == (int)rn && !first) ? end : R[i]; if (i == (int)rn && !(op >> 21 & 1)) v = base; wr32(a & ~3u, v); a += 4; first = 0; }
    if (mode) cpu_mode(mode);
    if (op >> 21 & 1) R[rn] = end;
  }
}

static void extra(u32 op) {                             /* multiplies, halfwords, swaps: bits 7 and 4 set */
  u32 rn = op >> 16 & 15, rd = op >> 12 & 15, rs = op >> 8 & 15, rm = op & 15, sh = op >> 5 & 3;
  if (!sh) {
    if (op >> 24 & 1) { u32 a = RG(rn), v; if (op >> 22 & 1) { v = rd8(a); wr8(a, R[rm]); } else { v = rd32(a); wr32(a, R[rm]); } R[rd] = v; return; }
    if (op >> 23 & 1) {
      u64 v = op >> 22 & 1 ? (u64)((s64)(s32)R[rm] * (s32)R[rs]) : (u64)R[rm] * R[rs];
      if (op >> 21 & 1) v += (u64)R[rn] << 32 | R[rd];
      R[rd] = (u32)v; R[rn] = (u32)(v >> 32); if (op >> 20 & 1) cpu.cpsr = (cpu.cpsr & ~(N | Z)) | (R[rn] & N) | (v ? 0 : Z); return;
    }
    u32 v = R[rm] * R[rs]; if (op >> 21 & 1) v += R[rd]; R[rn] = v; if (op >> 20 & 1) nz(v); return;
  }
  u32 off = op >> 22 & 1 ? (op >> 4 & 0xF0) | (op & 15) : R[rm], base = RG(rn), to = op >> 23 & 1 ? base + off : base - off, a = op >> 24 & 1 ? to : base;
  int wb = !(op >> 24 & 1) || (op >> 21 & 1);
  if (op >> 20 & 1) { u32 v = sh == 1 ? rd16(a) : sh == 2 ? (u32)(s32)(s8)rd8(a) : (u32)(s32)(s16)rd16(a); if (wb) R[rn] = to; R[rd] = v; }
  else if (sh == 1) { wr16(a, RG(rd)); if (wb) R[rn] = to; }
  else if (sh == 2) { u32 lo = rd32(a), hi = rd32(a + 4); if (wb) R[rn] = to; R[rd] = lo; R[(rd + 1) & 15] = hi; }
  else { wr32(a, R[rd]); wr32(a + 4, R[(rd + 1) & 15]); if (wb) R[rn] = to; }
}

static void misc(u32 op) {                              /* the holes of TST, TEQ, CMP, CMN without S */
  u32 rn = op >> 16 & 15, rd = op >> 12 & 15, rs = op >> 8 & 15, rm = op & 15, k = op >> 21 & 3;
  switch (op >> 4 & 15) {
    case 0: {
      if (!(op >> 21 & 1)) { R[rd] = op >> 22 & 1 ? cpu.spsr[bank(cpu.cpsr)] : cpu.cpsr; return; }
      u32 v = R[rm], mask = (op >> 16 & 1 ? 0xFFu : 0) | (op >> 19 & 1 ? 0xFF000000u : 0);
      if (op >> 22 & 1) { int b = bank(cpu.cpsr); cpu.spsr[b] = (cpu.spsr[b] & ~mask) | (v & mask); }
      else { if ((cpu.cpsr & 31) == 0x10) mask &= 0xFF000000u; mask &= ~T; cpu_mode((cpu.cpsr & ~mask) | (v & mask)); }
      return;
    }
    case 1: if (k == 1) { branch(RG(rm)); return; } if (k == 3) { u32 v = R[rm]; R[rd] = v ? (u32)__builtin_clz(v) : 32; return; } break;
    case 3: if (k == 1) { u32 a = RG(rm); R[14] = R[15]; branch(a); return; } break;
    case 5: { s64 a = (s32)R[rm], b = (s32)R[rn]; if (k & 2) b = sat(b * 2); R[rd] = (u32)sat(k & 1 ? a - b : a + b); return; }
    case 7: exception(0x17, 0x0C, R[15]); return;
    case 8: case 10: case 12: case 14: {
      s32 x = op >> 5 & 1 ? (s32)R[rm] >> 16 : (s16)R[rm], y = op >> 6 & 1 ? (s32)R[rs] >> 16 : (s16)R[rs];
      if (k == 0) { s32 p = x * y; s64 v = (s64)p + (s32)R[rd]; if (v != (s32)v) cpu.cpsr |= Q; R[rn] = (u32)v; }
      else if (k == 1) { s32 p = (s32)(((s64)(s32)R[rm] * y) >> 16); if (op >> 5 & 1) R[rn] = (u32)p; else { s64 v = (s64)p + (s32)R[rd]; if (v != (s32)v) cpu.cpsr |= Q; R[rn] = (u32)v; } }
      else if (k == 2) { s64 v = (s64)((u64)R[rn] << 32 | R[rd]) + (s64)(x * y); R[rd] = (u32)v; R[rn] = (u32)((u64)v >> 32); }
      else R[rn] = (u32)(x * y);
      return;
    }
  }
  cpu.undefined = op; exception(0x1B, 4, R[15]);
}

static void arm(u32 op) {
  u32 c = op >> 28;
  if (c != 14 && !cond(c, cpu.cpsr)) {
    if (c != 15) return;
    if ((op & 0x0E000000) == 0x0A000000) { R[14] = R[15]; R[15] = R[15] + 4 + ((s32)(op << 8) >> 6) + (op >> 23 & 2); cpu.cpsr |= T; }
    return;                                             /* PLD and the like */
  }
  if (c == 15) { if ((op & 0x0E000000) == 0x0A000000) { R[14] = R[15]; R[15] = R[15] + 4 + ((s32)(op << 8) >> 6) + (op >> 23 & 2); cpu.cpsr |= T; } return; }
  u32 rn = op >> 16 & 15, rd = op >> 12 & 15;
  switch (op >> 25 & 7) {
    case 0: if ((op & 0x90) == 0x90) { extra(op); return; } if ((op & 0x01900000) == 0x01000000) { misc(op); return; } /* fall through */
    case 1: {
      u32 carry = cpu.cpsr >> 29 & 1, b, a, s = op >> 20 & 1, late = 0;
      if (op >> 25 & 1) {
        if ((op & 0x01900000) == 0x01000000) {          /* MSR with a constant */
          u32 v = ROR(op & 255, op >> 7 & 30), mask = (op >> 16 & 1 ? 0xFFu : 0) | (op >> 19 & 1 ? 0xFF000000u : 0);
          if (op >> 22 & 1) { int k = bank(cpu.cpsr); cpu.spsr[k] = (cpu.spsr[k] & ~mask) | (v & mask); } else { mask &= ~T; cpu_mode((cpu.cpsr & ~mask) | (v & mask)); } return;
        }
        u32 n = op >> 7 & 30; b = op & 255; if (n) { b = ROR(b, n); carry = b >> 31; }
      } else if (op >> 4 & 1) { late = 4; u32 m = op & 15; b = shift(m == 15 ? R[15] + 8 : R[m], op >> 5 & 3, R[op >> 8 & 15], 1, &carry); }
      else b = shift(RG(op & 15), op >> 5 & 3, op >> 7 & 31, 0, &carry);
      a = rn == 15 ? R[15] + 4 + late : R[rn];
      u32 v, cin = cpu.cpsr >> 29 & 1; int logic = 0;
      switch (op >> 21 & 15) {
        case 0: v = a & b; logic = 1; break; case 1: v = a ^ b; logic = 1; break; case 2: v = add(a, ~b, 1, s); break; case 3: v = add(b, ~a, 1, s); break;
        case 4: v = add(a, b, 0, s); break; case 5: v = add(a, b, cin, s); break; case 6: v = add(a, ~b, cin, s); break; case 7: v = add(b, ~a, cin, s); break;
        case 8: v = a & b; nz(v); cpu.cpsr = (cpu.cpsr & ~C) | carry << 29; return; case 9: v = a ^ b; nz(v); cpu.cpsr = (cpu.cpsr & ~C) | carry << 29; return;
        case 10: add(a, ~b, 1, 1); return; case 11: add(a, b, 0, 1); return;
        case 12: v = a | b; logic = 1; break; case 13: v = b; logic = 1; break; case 14: v = a & ~b; logic = 1; break; default: v = ~b; logic = 1;
      }
      if (rd == 15) { if (s) { cpu_mode(cpu.spsr[bank(cpu.cpsr)]); R[15] = v & (cpu.cpsr & T ? ~1u : ~3u); } else R[15] = v & ~3u; return; }
      if (s && logic) { nz(v); cpu.cpsr = (cpu.cpsr & ~C) | carry << 29; }
      R[rd] = v; return;
    }
    case 3: if (op >> 4 & 1) break; /* fall through */
    case 2: {
      u32 off; if (op >> 25 & 1) { u32 cr = cpu.cpsr >> 29 & 1; off = shift(R[op & 15], op >> 5 & 3, op >> 7 & 31, 0, &cr); } else off = op & 0xFFF;
      u32 base = RG(rn), to = op >> 23 & 1 ? base + off : base - off, a = op >> 24 & 1 ? to : base; int wb = !(op >> 24 & 1) || (op >> 21 & 1);
      if (op >> 20 & 1) { u32 v = op >> 22 & 1 ? rd8(a) : rd32(a); if (wb) R[rn] = to; if (rd == 15) branch(v); else R[rd] = v; }
      else { u32 v = rd == 15 ? R[15] + 8 : R[rd]; if (op >> 22 & 1) wr8(a, v); else wr32(a, v); if (wb) R[rn] = to; }
      return;
    }
    case 4: block(op); return;
    case 5: if (op >> 24 & 1) R[14] = R[15]; R[15] += 4 + ((s32)(op << 8) >> 6); return;
    case 6: return;                                     /* no coprocessor with memory */
    case 7:
      if (op >> 24 & 1) { exception(0x13, 8, R[15]); return; }
      if (op >> 4 & 1) { if (op >> 20 & 1) { u32 v = mrc(op); if (rd == 15) cpu.cpsr = (cpu.cpsr & 0x0FFFFFFF) | (v & 0xF0000000u); else R[rd] = v; } else mcr(op, RG(rd)); }
      return;
  }
  cpu.undefined = op; exception(0x1B, 4, R[15]);
}

static void thumb(u32 op) {                             /* R[15] stands behind this halfword; as an operand it reads 4 ahead */
  u32 rd = op & 7, rs = op >> 3 & 7, c = cpu.cpsr >> 29 & 1, v;
  switch (op >> 13) {
    case 0:
      if ((op >> 11 & 3) == 3) { u32 b = op >> 10 & 1 ? op >> 6 & 7 : R[op >> 6 & 7]; R[rd] = op >> 9 & 1 ? add(R[rs], ~b, 1, 1) : add(R[rs], b, 0, 1); return; }
      v = shift(R[rs], op >> 11 & 3, op >> 6 & 31, 0, &c); R[rd] = v; nz(v); cpu.cpsr = (cpu.cpsr & ~C) | c << 29; return;
    case 1: { u32 r = op >> 8 & 7, i = op & 255; switch (op >> 11 & 3) { case 0: R[r] = i; nz(i); return; case 1: add(R[r], ~i, 1, 1); return; case 2: R[r] = add(R[r], i, 0, 1); return; default: R[r] = add(R[r], ~i, 1, 1); return; } }
    case 2:
      if (op >> 12 & 1) { u32 a = R[rs] + R[op >> 6 & 7]; switch (op >> 9 & 7) { case 0: wr32(a, R[rd]); return; case 1: wr16(a, R[rd]); return; case 2: wr8(a, R[rd]); return; case 3: R[rd] = (u32)(s32)(s8)rd8(a); return; case 4: R[rd] = rd32(a); return; case 5: R[rd] = rd16(a); return; case 6: R[rd] = rd8(a); return; default: R[rd] = (u32)(s32)(s16)rd16(a); return; } }
      if (op >> 11 & 1) { R[op >> 8 & 7] = rd32(((R[15] + 2) & ~3u) + (op & 255) * 4); return; }
      if (op >> 10 & 1) {
        u32 h = (op >> 4 & 8) | rd, m = op >> 3 & 15, b = m == 15 ? R[15] + 2 : R[m];
        switch (op >> 8 & 3) { case 0: v = (h == 15 ? R[15] + 2 : R[h]) + b; if (h == 15) R[15] = v & ~1u; else R[h] = v; return; case 1: add(R[h], ~b, 1, 1); return; case 2: if (h == 15) R[15] = b & ~1u; else R[h] = b; return; default: if (op >> 7 & 1) R[14] = R[15] | 1; branch(b); return; }
      }
      switch (op >> 6 & 15) {
        case 0: v = R[rd] &= R[rs]; nz(v); return; case 1: v = R[rd] ^= R[rs]; nz(v); return;
        case 2: case 3: case 4: case 7: { int t = (op >> 6 & 15) == 7 ? 3 : (int)(op >> 6 & 15) - 2; v = shift(R[rd], t, R[rs], 1, &c); R[rd] = v; nz(v); cpu.cpsr = (cpu.cpsr & ~C) | c << 29; return; }
        case 5: R[rd] = add(R[rd], R[rs], c, 1); return; case 6: R[rd] = add(R[rd], ~R[rs], c, 1); return; case 8: nz(R[rd] & R[rs]); return; case 9: R[rd] = add(0, ~R[rs], 1, 1); return;
        case 10: add(R[rd], ~R[rs], 1, 1); return; case 11: add(R[rd], R[rs], 0, 1); return; case 12: v = R[rd] |= R[rs]; nz(v); return; case 13: v = R[rd] *= R[rs]; nz(v); return; case 14: v = R[rd] &= ~R[rs]; nz(v); return; default: v = R[rd] = ~R[rs]; nz(v); return;
      }
    case 3: { u32 i = op >> 6 & 31, a = R[rs] + (op >> 12 & 1 ? i : i * 4); if (op >> 11 & 1) R[rd] = op >> 12 & 1 ? rd8(a) : rd32(a); else if (op >> 12 & 1) wr8(a, R[rd]); else wr32(a, R[rd]); return; }
    case 4: if (op >> 12 & 1) { u32 a = R[13] + (op & 255) * 4, r = op >> 8 & 7; if (op >> 11 & 1) R[r] = rd32(a); else wr32(a, R[r]); } else { u32 a = R[rs] + (op >> 6 & 31) * 2; if (op >> 11 & 1) R[rd] = rd16(a); else wr16(a, R[rd]); } return;
    case 5:
      if (!(op >> 12 & 1)) { R[op >> 8 & 7] = (op >> 11 & 1 ? R[13] : (R[15] + 2) & ~3u) + (op & 255) * 4; return; }
      if ((op & 0x0F00) == 0) { R[13] += op & 128 ? -(op & 127) * 4 : (op & 127) * 4; return; }
      if ((op & 0x0600) == 0x0400) {
        if (op >> 11 & 1) { u32 a = R[13]; for (int i = 0; i < 8; i++) if (op >> i & 1) { R[i] = rd32(a); a += 4; } if (op >> 8 & 1) { u32 t = rd32(a); a += 4; R[13] = a; branch(t); return; } R[13] = a; }
        else { u32 n = op >> 8 & 1; for (int i = 0; i < 8; i++) n += op >> i & 1; u32 a = R[13] -= n * 4; for (int i = 0; i < 8; i++) if (op >> i & 1) { wr32(a, R[i]); a += 4; } if (op >> 8 & 1) wr32(a, R[14]); }
        return;
      }
      break;
    case 6:
      if (!(op >> 12 & 1)) { u32 r = op >> 8 & 7, a = R[r]; int in = op >> r & 1; for (int i = 0; i < 8; i++) if (op >> i & 1) { if (op >> 11 & 1) R[i] = rd32(a); else wr32(a, R[i]); a += 4; } if (!(op >> 11 & 1) || !in) R[r] = a; return; }
      if ((op >> 8 & 15) == 15) { exception(0x13, 8, R[15]); return; }
      if (cond(op >> 8 & 15, cpu.cpsr)) R[15] += 2 + (u32)((s32)(s8)op * 2); return;
    default:
      switch (op >> 11 & 3) {
        case 0: R[15] += 2 + (u32)((s32)(op << 21) >> 20); return;
        case 2: R[14] = R[15] + 2 + (u32)((s32)(op << 21) >> 9); return;
        default: { u32 to = R[14] + (op & 0x7FF) * 2; R[14] = R[15] | 1; if ((op >> 11 & 3) == 1) { cpu.cpsr &= ~T; R[15] = to & ~3u; } else R[15] = to; return; }
      }
  }
  cpu.undefined = op; exception(0x1B, 4, R[15]);
}

/* ---- the short way: bits 27 to 20 and 7 to 4 pick a case that is compiled for just that form; everything rare goes through arm() ----
 * In here the flags are kept apart: N and Z as the last result, C and V as 0 or 1. They go back into cpsr before anything outside reads it. */
#define INLINE static inline __attribute__((always_inline))
static u8 kinds[4096];
/* pass[c << 4 | NZCV]: whether condition c holds */
static u8 pass[256];
void cpu_init(void) {
  for (u32 c = 0; c < 16; c++) for (u32 f = 0; f < 16; f++) pass[c << 4 | f] = (u8)cond(c, f << 28);
  for (u32 k = 0; k < 4096; k++) {
    u32 hi = k >> 4, lo = k & 15, t = hi >> 5, s = hi & 1, o = hi >> 1 & 15, v = 0;
    if (t == 0 && (lo & 9) == 9) v = 77;
    else if ((t == 0 && !(lo & 1)) || t == 1) v = (o & 12) == 8 && !s ? 0 : 1 + (o << 2 | s << 1 | t);
    else if (t == 2 && hi & 16 && !(hi & 2)) v = 65 + ((hi & 1) << 2 | (hi & 4) >> 1 | (hi >> 3 & 1));
    else if (t == 5) v = hi & 16 ? 74 : 73;
    else if (t == 4) v = 75;
    kinds[k] = (u8)v;
  }
}
typedef struct { u32 n, z, c, v; } Flags;                 /* n: bit 31 is N; z: zero when Z is set */
#define OUT() (cpu.cpsr = (cpu.cpsr & 0x0FFFFFFFu) | (f.n & N) | (f.z ? 0 : Z) | f.c << 29 | f.v << 28)
#define IN() (f.n = cpu.cpsr, f.z = ~cpu.cpsr & Z, f.c = cpu.cpsr >> 29 & 1, f.v = cpu.cpsr >> 28 & 1)
INLINE u32 plus(u32 a, u32 b, u32 c, u32 s, Flags *f) {
  if (!s) return a + b + c;
  u64 r = (u64)a + b + c; u32 v = (u32)r; f->n = f->z = v; f->c = (u32)(r >> 32); f->v = (~(a ^ b) & (a ^ v)) >> 31; return v;
}
INLINE void alu(u32 op, u32 o, u32 s, u32 imm, Flags *f) {
  u32 rn = op >> 16 & 15, rd = op >> 12 & 15, b, carry = f->c; int logic = o < 2 || o == 8 || o == 9 || o > 11;
  if (imm) { u32 n = op >> 7 & 30; b = op & 255; if (n) { b = ROR(b, n); carry = b >> 31; } }
  else { u32 m = op & 15, n = op >> 7 & 31, t = op >> 5 & 3; b = RG(m); if (op & 0xFF0) { if (n && t == 0) { carry = b >> (32 - n) & 1; b <<= n; } else b = shift(b, t, n, 0, &carry); } }
  u32 a = RG(rn), v;
  switch (o) {
    case 0: case 8: v = a & b; break; case 1: case 9: v = a ^ b; break; case 2: case 10: v = plus(a, ~b, 1, s, f); break; case 3: v = plus(b, ~a, 1, s, f); break; case 4: case 11: v = plus(a, b, 0, s, f); break;
    case 5: v = plus(a, b, f->c, s, f); break; case 6: v = plus(a, ~b, f->c, s, f); break; case 7: v = plus(b, ~a, f->c, s, f); break;
    case 12: v = a | b; break; case 13: v = b; break; case 14: v = a & ~b; break; default: v = ~b;
  }
  if (s && logic) { f->n = f->z = v; f->c = carry; }
  if ((o & 12) != 8) R[rd] = v;
}
INLINE void memory(u32 op, u32 load, u32 byte, u32 up) {
  u32 rn = op >> 16 & 15, rd = op >> 12 & 15, a = RG(rn); a = up ? a + (op & 0xFFF) : a - (op & 0xFFF);
  if (load) { u32 v = byte ? rd8(a) : rd32(a); if (rd == 15) branch(v); else R[rd] = v; }
  else { u32 v = rd == 15 ? R[15] + 8 : R[rd]; if (byte) wr8(a, v); else wr32(a, v); }
}

/* Up to `count` instructions; ends early when something sets cpu.stop. Returns how many ran. */
int cpu_run(int count) {
  int left = count; Flags f; cpu.stop = cpu.idle = 0; IN();
  while (left > 0 && !cpu.stop) {
    if (cpu.cpsr & T) { OUT(); do { left--; u32 pc = R[15]; R[15] = pc + 2; thumb(rd16(pc)); } while (left > 0 && !cpu.stop && cpu.cpsr & T); IN(); continue; }
    left--;
    u32 pc = R[15], o = pc - RAM_BASE, op = o < RAM_SIZE ? *(u32 *)(ram + o) : bus_read(pc, 4), c = op >> 28;
    R[15] = pc + 4;
    if (c != 14) {
      if (c == 15) { OUT(); arm(op); IN(); continue; }
      int go;
      switch (c) { case 0: go = !f.z; break; case 1: go = f.z != 0; break; case 2: go = (int)f.c; break; case 3: go = !f.c; break;
        default: go = pass[c << 4 | (f.n >> 28 & 8) | (f.z ? 0 : 4) | f.c << 1 | f.v]; }
      if (!go) continue;
    }
    switch (kinds[(op >> 16 & 0xFF0) | (op >> 4 & 15)]) {
#define A1(o, s, i) case 1 + ((o) << 2 | (s) << 1 | (i)): if (((o) & 12) != 8 && (op >> 12 & 15) == 15) goto rare; alu(op, o, s, i, &f); break;
#define A2(o) A1(o, 0, 0) A1(o, 0, 1) A1(o, 1, 0) A1(o, 1, 1)
      A2(0) A2(1) A2(2) A2(3) A2(4) A2(5) A2(6) A2(7) A1(8, 1, 0) A1(8, 1, 1) A1(9, 1, 0) A1(9, 1, 1) A1(10, 1, 0) A1(10, 1, 1) A1(11, 1, 0) A1(11, 1, 1) A2(12) A2(13) A2(14) A2(15)
#define M1(l, b, u) case 65 + ((l) << 2 | (b) << 1 | (u)): memory(op, l, b, u); break;
      M1(0, 0, 0) M1(0, 0, 1) M1(0, 1, 0) M1(0, 1, 1) M1(1, 0, 0) M1(1, 0, 1) M1(1, 1, 0) M1(1, 1, 1)
      case 74: R[14] = R[15]; /* fall through */
      case 73: R[15] += 4 + ((s32)(op << 8) >> 6); break;
      case 75: if (op >> 22 & 1) { OUT(); block(op); IN(); } else block(op); break;       /* with ^ it changes the mode */
      default: rare:
        if (op == TRAP) { R[15] = pc; OUT(); int t = trap(pc); if (t == 1) { IN(); goto end; } if (!t) { IN(); continue; } op = trap_op; R[15] = pc + 4; }
        OUT(); if (kinds[(op >> 16 & 0xFF0) | (op >> 4 & 15)] == 77) extra(op); else arm(op); IN();
    }
  }
end:
  OUT();
  return count - left;
}
