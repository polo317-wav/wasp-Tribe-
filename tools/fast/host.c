/* SPDX-License-Identifier: GPL-2.0-only
 * The card of the browser's machine (emulator/arm) as a piece of memory, for its use as a library of this computer: dev.py. */
#include "../../emulator/arm/cpu.h"
static u8 *card; static int writes, fail;               /* fail: from this many writes on the card takes nothing any more, as if pulled out */
void card_read(u32 lba, u8 *to) { __builtin_memcpy(to, card + (u64)lba * 512, 512); }
void card_write(u32 lba, const u8 *from) { writes++; if (fail && writes >= fail) return; __builtin_memcpy(card + (u64)lba * 512, from, 512); }
void set_card(u8 *at) { card = at; }
void fail_card(int after) { fail = after ? writes + after : 0; }
int card_written(void) { return writes; }
u32 program_counter(void) { return cpu.r[15]; }
