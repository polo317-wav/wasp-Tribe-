; Hacktribe on the blue Electribe 2 (Groovebox): its OSC dial passes over 225 of Hacktribe's 240 steps of the X and VPM oscillators, so the list is about
; as long as Korg's blue one has it. They stay in the firmware: a pattern that uses one keeps it. EXIT held at power-on: the dial as Hacktribe has it.
; Assembled by tools/osc_blau.py into firmware/osc-blau.json; not part of the Sampler's file.
.org @CODE_AT@
; Z clear when slot r4 holds one of the hidden oscillators; r12 and the flags change
ob_hidden:
    push {r0, r1, lr}
    ldr r12, =274
    cmp r4, r12
    bhs ob_no
    ldr r12, =0xC033E6F8
    ldr r12, [r12]
    cmp r12, #0
    beq ob_look
    ldr r12, [r12, #0x18]
    tst r12, #0x2000
    bne ob_no
ob_look:
    ldr r12, =0xC047B08C
    add r12, r12, r4, lsl #5
    ldrb r0, [r12, #0x13]
    cmp r0, #0
    bne ob_no
    ldrb r12, [r12, #0x12]
    cmp r12, #0x32
    bhs ob_no
    ldr r12, =ob_bits
    mov r0, r4, lsr #5
    ldr r12, [r12, r0, lsl #2]
    and r0, r4, #31
    mov r1, #1
    tst r12, r1, lsl r0
    pop {r0, r1, pc}
ob_no:
    cmp r12, r12
    pop {r0, r1, pc}
; replaces cmp r4, #0x1A4 in the OSC selector: greater also for a hidden one
ob_sel:
    push {lr}
    bl ob_hidden
    pop {lr}
    bne ob_far
    cmp r4, #0x1A4
    bx lr
ob_far:
    mov r12, #1
    cmp r12, #0
    bx lr
; replaces cmp r0, #0 behind the category search's question whether slot r4 holds something: no for a hidden one
ob_cat:
    cmp r0, #0
    bxeq lr
    push {lr}
    bl ob_hidden
    pop {lr}
    movne r0, #0
    cmp r0, #0
    bx lr
.pool
.align 4
ob_bits:
@BITS@
