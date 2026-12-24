; WASP 303 at the note itself. Every note-on of the firmware (0xC005AD44: r0 = part, r1 = where from, r2 = note, r3 = velocity) goes through
; here first. For the 303 part it gives the sound engine the values of this one note: Glide only when a note of the part is still held (the
; step before is a TIE, or two pads overlap), and with a velocity from 120 an accent: more EG INT, shorter decay, louder, and a little more
; with each accent in a row. The pattern is not written, no CC is sent and no motion is recorded: the calls go to the engine's own setter
; (0xC004B208: object, part, number, value, 1 to act at once), which the setters of the panel call last.
.equ W3_NOTE_ON_REST, 0xC005AD48
.equ W3_ENGINE_SET, 0xC004B208
.equ W3_ENGINE, 0xC0348930      ; pointer to the engine's copy, 0x24 bytes a part
.equ W3_PATTERN, 0xC033E6A4     ; pointer to the pattern in RAM, its parts from +4 + 0x800, 0x330 each
.equ W3_NUMBER, 0xC06B2420
.equ W3_HELD, 0xC068D0DE        ; 128 bytes a part, one a note: not 0 while something holds it
.equ W3_FROM, 120
; state: on, part, accent 0 to 4, the part we changed (255 none); accents in a row, pattern number; then four bytes each for EG INT, decay,
; level and glide: the user's value, the pattern's byte when last seen, what we last set
.equ W3_ON, 0
.equ W3_PART, 1
.equ W3_ACCENT, 2
.equ W3_CHANGED, 3
.equ W3_RUN, 4
.equ W3_LAST, 5
.equ W3_BASE, 8
.equ W3_SEEN, 12
.equ W3_DONE, 16

w3_note_on:
    push {r0-r12, lr}
    ldr r4, =w3_state
    ldrb r1, [r4, #W3_ON]
    cmp r1, #0
    beq w3_go
    ldrb r1, [r4, #W3_PART]
    cmp r1, r0
    bne w3_go
    cmp r3, #0
    beq w3_go
    mov r5, #0                  ; r5 = accent
    cmp r3, #W3_FROM
    ldrbhs r5, [r4, #W3_ACCENT]
    ldrb r1, [r4, #W3_RUN]
    cmp r5, #0
    moveq r1, #0
    addne r1, r1, #1
    cmp r1, #3
    movhi r1, #3
    strb r1, [r4, #W3_RUN]
    ldr r1, =W3_HELD
    add r1, r1, r0, lsl #7
    mov r2, #128
    mov r6, #0                  ; r6 = slide
w3_held:
    ldrb r3, [r1], #1
    orr r6, r6, r3
    subs r2, r2, #1
    bne w3_held
    bl w3_apply
w3_go:
    pop {r0-r12, lr}
    push {r4, r5, r6, r7, r8, r9, r10, r11, lr}     ; the instruction that stood there
    ldr pc, =W3_NOTE_ON_REST
.pool

; r0 = part, r4 = state, r5 = accent, r6 = slide, or r6 = -1: the user's values. Clobbers all but r4.
w3_apply:
    push {lr}
    sub sp, sp, #4
    mov r7, r0
    ldr r8, =W3_PATTERN
    ldr r8, [r8]
    cmp r8, #0
    beq w3_apply_out
    mov r1, #0x330
    mul r2, r7, r1
    add r8, r8, r2
    add r8, r8, #0x800
    add r8, r8, #4              ; r8 = the part in the pattern
    ldr r9, =W3_ENGINE
    ldr r9, [r9]
    add r2, r7, r7, lsl #3
    add r9, r9, r2, lsl #2      ; r9 = its values in the engine
    ldr r0, =W3_NUMBER
    ldrb r0, [r0]
    ldrb r1, [r4, #W3_LAST]
    ldrb r2, [r4, #W3_CHANGED]
    strb r0, [r4, #W3_LAST]
    strb r7, [r4, #W3_CHANGED]
    mov r11, #0                 ; r11 = 1: another part or pattern than last time, what we noted does not count
    cmp r0, r1
    movne r11, #1
    cmp r2, r7
    movne r11, #1
    mov r10, #0
w3_value:
    ldr r12, =w3_places
    add r12, r12, r10, lsl #2
    ldrb r0, [r12]
    ldrb r0, [r8, r0]           ; r0 = the pattern's byte
    ldrb r1, [r12, #1]
    ldrb r1, [r9, r1]           ; r1 = the engine's
    add r12, r4, r10
    ldrb r2, [r12, #W3_BASE]
    cmp r11, #0
    bne w3_theirs
    ldrb r3, [r12, #W3_SEEN]
    cmp r3, r0
    bne w3_theirs               ; a knob was turned
    ldrb r3, [r12, #W3_DONE]
    cmp r3, r1
    movne r2, r1                ; motion set it
    b w3_base
w3_theirs:
    mov r2, r0
w3_base:
    strb r2, [r12, #W3_BASE]
    strb r0, [r12, #W3_SEEN]
    mov r3, r2, lsl #24
    mov r3, r3, asr #24         ; r3 = the value for this note
    cmn r6, #1
    beq w3_set
    cmp r10, #1
    blt w3_eg
    beq w3_decay
    cmp r10, #2
    beq w3_level
    cmp r6, #0
    moveq r3, #0
    b w3_set
w3_eg:
    ldrb r0, [r4, #W3_RUN]
    add r0, r0, #7              ; 8, 9, 10 for each accent in a row
    mul r2, r5, r0
    add r3, r3, r2
    cmp r3, #63
    movgt r3, #63
    b w3_set
w3_decay:
    add r2, r5, r5, lsl #1
    subs r3, r3, r2, lsl #1     ; 6 for each step of ACCENT
    movmi r3, #0
    b w3_set
w3_level:
    add r2, r5, r5, lsl #3
    add r3, r3, r2
    cmp r3, #127
    movgt r3, #127
w3_set:
    and r0, r3, #255
    strb r0, [r12, #W3_DONE]
    cmp r0, r1
    beq w3_next
    ldr r12, =w3_places
    add r12, r12, r10, lsl #2
    ldrb r2, [r12, #2]
    mov r0, #1
    str r0, [sp]
    ldr r0, =W3_ENGINE
    ldr r0, [r0]
    mov r1, r7
    ldr r12, =W3_ENGINE_SET
    blx r12
w3_next:
    add r10, r10, #1
    cmp r10, #4
    blo w3_value
w3_apply_out:
    add sp, sp, #4
    pop {pc}

; korg.file.frame(array, 102, setting): setting = on + part * 2 + accent * 32. Gives the part it had its own values back when that changes.
w3_glue:
    push {r4-r12, lr}
    ldr r4, =w3_state
    and r0, r2, #1
    mov r1, r2, lsr #1
    and r1, r1, #15
    mov r2, r2, lsr #5
    and r2, r2, #7
    cmp r2, #4
    movhi r2, #4
    strb r0, [r4, #W3_ON]
    strb r1, [r4, #W3_PART]
    strb r2, [r4, #W3_ACCENT]
    ldrb r3, [r4, #W3_CHANGED]
    cmp r3, #16
    bhs w3_glue_out
    cmp r0, #0
    beq w3_glue_back
    cmp r1, r3
    beq w3_glue_out
w3_glue_back:
    mov r0, r3
    mvn r6, #0
    bl w3_apply
    mov r0, #255
    strb r0, [r4, #W3_CHANGED]
w3_glue_out:
    mov r0, #0
    mov r1, #ERR_OK
    pop {r4-r12, pc}
.pool

w3_places:                      ; in the pattern's part, in the engine's part, the engine's number
    .byte 15, 0x25, 0x20, 0
    .byte 21, 0x2B, 0x25, 0
    .byte 24, 0x2E, 0x26, 0
    .byte 37, 0x37, 0x1B, 0
w3_state:
    .byte 0, 0, 0, 255
    .word 0, 0, 0, 0
