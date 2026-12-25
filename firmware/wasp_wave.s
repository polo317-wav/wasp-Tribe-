; The waveform page of Wasptribe (firmware/welle.js). The samples lie in the DSP's memory, where the ARM cannot look while they play, so an
; overview is made while they load: the loader writes each block to the DSP from ARM RAM, and the two calls that do it
; (0xC003631C, 0xC00363E0: r0 = source, r1 = byte offset in the DSP's memory, r2 = 16 bit words) go through here first.
; One byte per 128 bytes of sample memory, its highest peak from 0 to 127, at WAVE_MAP + offset / 128.
.equ WAVE_WRITE, 0xC004EF28
.equ WAVE_MAP, 0xC3F00000       ; 256 KB, 32 MB of sample memory; nothing of the firmware lies there (docs/messungen/2026-10-22-ram-frei.md)
.equ WAVE_MAP_BYTES, 0x40000
.equ WAVE_PATTERN, 0xC033E6A4   ; pointer to the pattern in RAM, its parts from +4 + 0x800, 0x330 each, +8 the sample
.equ WAVE_PLAYBACK, 0xC0362EE8  ; 16 bytes a sample: start in the DSP's memory, loop and end from there
.equ WAVE_META, 0xC036AD88      ; 0x45C bytes a sample: place in the DSP's memory, length in bytes
.equ WAVE_METER, 0xC033E4F4     ; pointer to what the DSP last reported, the levels of the output at +0x13 and +0x17
.equ WAVE_SAMPLES, 999

wave_load_a:
    bl wave_note
    bl WAVE_WRITE
    ldr pc, =0xC0036320
wave_load_b:
    bl wave_note
    bl WAVE_WRITE
    ldr pc, =0xC00363E4
.pool

; r0 = source, r1 = DSP byte offset, r2 = words. Keeps every register.
wave_note:
    push {r0-r12, lr}
    ldr r12, =WAVE_MAP
    ldr r11, =WAVE_MAP_BYTES
    add r10, r0, r2, lsl #1     ; the end of the source
    mov r9, r1, lsr #7          ; the byte of the map
    ands r8, r1, #127
    moveq r4, #0                ; a block that starts inside a map byte adds to it
    beq wave_note_byte
    cmp r9, r11
    bhs wave_note_out
    ldrb r4, [r12, r9]
    mov r4, r4, lsl #8
wave_note_byte:
    cmp r9, r11
    bhs wave_note_out
    rsb r7, r8, #128            ; bytes left of this map byte
    mov r8, #0
    add r7, r0, r7
    cmp r7, r10
    movhi r7, r10
wave_note_loop:                 ; every other word is enough for a picture
    cmp r0, r7
    bhs wave_note_store
    .word 0xE0D050F4            ; ldrsh r5, [r0], #4
    cmp r5, #0
    rsblt r5, r5, #0
    cmp r5, r4
    movgt r4, r5
    b wave_note_loop
wave_note_store:
    mov r0, r7
    mov r4, r4, lsr #8
    cmp r4, #127
    movhi r4, #127
    strb r4, [r12, r9]
    mov r4, #0
    add r9, r9, #1
    cmp r0, r10
    blo wave_note_byte
wave_note_out:
    pop {r0-r12, pc}
.pool
wave_note_end:

; korg.file.frame(array, 100, part): 128 peaks of the part's sample, then start, end and length in bytes (131 slots). r0 = 1, or 0 for
; an oscillator or an empty slot. korg.file.frame(array, 101, 0): r0 = the levels of the output, left * 256 + right, 0 to 127 each.
wave_glue:
    cmp r1, #102
    beq w3_glue
    cmp r1, #108
    bhs k_mod
    cmp r1, #107
    beq k_put
    cmp r1, #106
    beq w3_put
    cmp r1, #105
    beq w3_ask
    cmp r1, #102
    bhi wm_glue
    cmp r1, #101
    beq wave_level
    mov r3, r0, lsr #16
    cmp r3, #131
    movlo r0, #0
    movlo r1, #ERR_OK
    bxlo lr
    push {r4-r11, lr}
    ldr r4, =HOOK_RUNTIME
    ldr r4, [r4, #RT_ENTRY]
    ldr r4, [r4, #SCRIPT_ENTRY_VARS]
    mov r3, r0, lsl #16
    add r4, r4, r3, lsr #14
    cmp r2, #16
    bhs wave_none
    ldr r0, =WAVE_PATTERN
    ldr r0, [r0]
    mov r1, #0x330
    mul r3, r2, r1
    add r0, r0, r3
    add r0, r0, #0x800
    ldrb r1, [r0, #12]
    ldrb r2, [r0, #13]
    orr r5, r1, r2, lsl #8      ; the slot, from 0
    ldr r0, =WAVE_SAMPLES
    cmp r5, r0
    bhs wave_none
    ldr r0, =WAVE_META
    ldr r1, =0x45C
    mul r2, r5, r1
    add r0, r0, r2
    ldr r6, [r0]                ; the place
    ldr r7, [r0, #4]            ; the length
    add r0, r6, r7
    cmp r7, #256
    blo wave_none
    cmp r0, #0x2000000
    bhi wave_none
    cmp r6, #0x2000000
    bhs wave_none
    ldr r0, =WAVE_PLAYBACK
    add r0, r0, r5, lsl #4
    ldr r1, [r0]
    sub r1, r1, r6
    str r1, [r4, #512]
    ldr r2, [r0, #8]
    add r1, r1, r2
    str r1, [r4, #516]
    str r7, [r4, #520]
    ldr r12, =WAVE_MAP
    mov r5, #0
wave_column:
    mul r0, r7, r5
    add r8, r6, r0, lsr #7
    mov r8, r8, lsr #7
    add r5, r5, #1
    mul r0, r7, r5
    add r9, r6, r0, lsr #7
    mov r9, r9, lsr #7
    sub r10, r9, r8
    mov r10, r10, lsr #6        ; a long sample: 64 looks a column
    add r10, r10, #1
    mov r11, #0
wave_peak:
    ldrb r0, [r12, r8]
    cmp r0, r11
    movhi r11, r0
    add r8, r8, r10
    cmp r8, r9
    blo wave_peak
    str r11, [r4], #4
    cmp r5, #128
    blo wave_column
    mov r0, #1
    b wave_done
wave_none:
    mov r0, #0
wave_done:
    mov r1, #ERR_OK
    pop {r4-r11, pc}
wave_level:
    ldr r2, =WAVE_METER
    ldr r2, [r2]
    mov r0, #0
    mov r1, #ERR_OK
    cmp r2, #0
    bxeq lr
    ldrb r0, [r2, #0x13]
    ldrb r2, [r2, #0x17]
    tst r0, #0x80
    movne r0, #0
    tst r2, #0x80
    movne r2, #0
    orr r0, r2, r0, lsl #8
    bx lr
.pool
