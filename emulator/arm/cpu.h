/* SPDX-License-Identifier: GPL-2.0-only
 * An ARM926EJ-S (ARMv5TE, ARM and Thumb code) as a plain interpreter. No MMU: the firmware maps its memory one to one. */
#include <stdint.h>
typedef uint8_t u8; typedef uint16_t u16; typedef uint32_t u32; typedef uint64_t u64;
typedef int8_t s8; typedef int16_t s16; typedef int32_t s32; typedef int64_t s64;

#define RAM_BASE 0xC0000000u
#define RAM_SIZE 0x04000000u
extern u8 ram[RAM_SIZE];
u32 bus_read(u32 a, int size);
void bus_write(u32 a, u32 v, int size);
int trap(u32 pc);                        /* one of the firmware's places the model answers itself: 0 done, 1 ends the slice, 2 run trap_op */
extern u32 trap_op;

typedef struct { u32 r[16], cpsr, spsr[6], bank13[6], bank14[6], fiq[5], usr[5], cp15[16]; int stop, idle; u32 undefined; } Cpu;
extern Cpu cpu;
#define TRAP 0xE7F0DEF0u                 /* an undefined instruction, put where trap() is asked */
void cpu_init(void);
int cpu_run(int count);
void cpu_mode(u32 mode);
