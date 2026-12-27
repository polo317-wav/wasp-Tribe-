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
.equ W3_DIV, 0xC00021FC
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
.equ W3_SEEN, 16
.equ W3_DONE, 24
.equ W3_VALUES, 5
.equ W3_FX, 32                  ; 16 bytes: the unit for the insert effect's second stage (0 none), its parameters 0 to 14 from 1 on (255: as Korg's record has it)
.equ W3_FX_PARAMS, 15
.equ W3_SWEEP, 48               ; 0 to 10: how far the cutoff wanders up and back, note by note
.equ W3_TIME, 49                ; in how many notes
.equ W3_RAND, 50                ; 0 to 10: how far each note's cutoff strays
.equ W3_AT, 51                  ; the note of the sweep it is at
.equ W3_SEED, 52
; insert effects: 0xC003ECF0 loads the preset of a part, stage 1 and then stage 2, each from the record its getter names
.equ W3_FX_RECORD, 0xC003E738   ; (index) -> record of 0x20C bytes
.equ W3_FX_LOAD, 0xC003EDEC     ; (index, tempo * 10, part)
.equ W3_FX_LOADED, 0xC034680E   ; the index each part has, two bytes a part
.equ W3_FX_UNIT1, 298           ; in the record: the unit of stage 1, of stage 2, its two parameters
.equ W3_FX_UNIT2, 372
.equ W3_FX_PARAMS2, 383
.equ W3_TEMPO_OBJ, 0xC03403B8
.equ W3_TEMPO, 0xC002BF70
.equ W3_SEQ, 0xC004A7D8
.equ W3_WINDOW, 0xC03404C0      ; the screen manager, its window at +0x24
.equ W3_WINDOW_SHUT, 0xC0083E30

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
    ldrb r0, [r4, #W3_AT]
    ldrb r1, [r4, #W3_TIME]
    add r0, r0, #1
    cmp r0, r1
    movhs r0, #0
    strb r0, [r4, #W3_AT]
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
    cmp r10, #4
    beq w3_cutoff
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
    b w3_set
w3_cutoff:                      ; the user's cutoff, plus the sweep: a triangle over TIME notes, up to 8 for each step; plus RAND: up to 5 each way
    ldrb r0, [r4, #W3_SWEEP]
    cmp r0, #0
    beq w3_cutoff_rand
    ldrb r2, [r4, #W3_AT]
    ldrb r1, [r4, #W3_TIME]
    rsb r5, r2, r1
    cmp r2, r5
    movhi r2, r5                ; 0 up to half of TIME and down again
    mov r5, #16
    mul r5, r0, r5
    mul r0, r5, r2
    push {r3, r12}
    ldr r12, =W3_DIV
    blx r12                     ; by TIME: 8 * SWEEP at the top
    pop {r3, r12}
    add r3, r3, r0
w3_cutoff_rand:
    ldrb r0, [r4, #W3_RAND]
    cmp r0, #0
    beq w3_cutoff_done
    ldr r1, [r4, #W3_SEED]
    ldr r2, =1103515245
    mul r1, r2, r1
    ldr r2, =12345
    add r1, r1, r2
    str r1, [r4, #W3_SEED]
    mov r1, r1, lsr #24         ; 0 to 255
    sub r1, r1, #128
    mov r2, #5
    mul r2, r0, r2
    mul r0, r1, r2
    add r3, r3, r0, asr #7
w3_cutoff_done:
    cmp r3, #0
    movlt r3, #0
    cmp r3, #127
    movgt r3, #127
    ldr r12, =w3_places         ; r1 = the engine's value again
    add r12, r12, r10, lsl #2
    ldrb r1, [r12, #1]
    ldrb r1, [r9, r1]
    add r12, r4, r10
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
    cmp r10, #W3_VALUES
    blo w3_value
w3_apply_out:
    add sp, sp, #4
    pop {pc}

; The 303's own effect, on the free second stage of the part's insert effect. Stands at 0xC003ED94, where the loader asks for the record of
; stage 2: r9 = index, r10 = 2 * part + 1, and wants the record in r0. For the 303 part it gets a copy of its record whose stage 2 is the unit
; chosen, as a preset of the firmware has it on stage 2, with our parameters. The presets themselves stay as they are.
w3_stage2:
    push {r4-r7, lr}
    mov r0, r9
    bl w3_record
    mov r6, r0
    ldr r4, =w3_state
    ldrb r1, [r4, #W3_ON]
    cmp r1, #0
    beq w3_stage2_kick
    ldrb r1, [r4, #W3_PART]
    cmp r1, r10, lsr #1
    addeq r4, r4, #W3_FX
    beq w3_stage2_unit
w3_stage2_kick:                 ; WASP KICK's part, in a pattern where that part carries the kick's modulation type (wasp_kick.s)
    ldr r4, =k_state
    ldrb r1, [r4, #K_ON]
    cmp r1, #0
    beq w3_stage2_out
    ldrb r1, [r4, #K_PART]
    cmp r1, r10, lsr #1
    bne w3_stage2_out
    ldr r2, =W3_PATTERN
    ldr r2, [r2]
    cmp r2, #0
    beq w3_stage2_out
    mov r3, #0x330
    mul r5, r1, r3
    add r2, r2, r5
    add r2, r2, #0x800
    ldrb r2, [r2, #20]          ; 4 + 16: MOD TYPE
    cmp r2, #K_TYPE
    bne w3_stage2_out
    add r4, r4, #K_FX
w3_stage2_unit:                 ; r4 = the unit and its parameters
    ldrb r5, [r4]
    cmp r5, #0
    beq w3_stage2_out
    mov r0, r6
    mov r1, r5
    bl w3_fits
    cmp r0, #0
    beq w3_stage2_out
    mov r7, #0
w3_stage2_find:
    mov r0, r7
    bl w3_record
    ldrb r1, [r0, #W3_FX_UNIT2]
    cmp r1, r5
    beq w3_stage2_found
    add r7, r7, #1
    cmp r7, #100
    blo w3_stage2_find
    mov r7, #0                  ; none has it on stage 2: the block of one that has it on stage 1, it is built the same
w3_stage2_first:
    mov r0, r7
    bl w3_record
    ldr r1, =W3_FX_UNIT1
    ldrb r1, [r0, r1]
    cmp r1, r5
    subeq r0, r0, #W3_FX_UNIT2-W3_FX_UNIT1
    beq w3_stage2_found
    add r7, r7, #1
    cmp r7, #100
    blo w3_stage2_first
    b w3_stage2_out
w3_stage2_found:
    ldr r2, =w3_scratch
    ldr r3, =k_state+4
    cmp r4, r3
    ldreq r2, =k_scratch
    mov r1, #0
w3_stage2_copy:
    sub r3, r1, #W3_FX_UNIT2    ; the block of stage 2 from there, all else from the part's own record
    cmp r3, #74
    ldrblo r3, [r0, r1]
    ldrbhs r3, [r6, r1]
    strb r3, [r2, r1]
    add r1, r1, #1
    cmp r1, #0x20C
    blo w3_stage2_copy
    mov r6, r2
    mov r1, #1                  ; the block's fifth byte is its stage
    strb r1, [r6, #W3_FX_UNIT2+4]
    ldr r3, =W3_FX_PARAMS2
    add r3, r6, r3
    add r4, r4, #1
    mov r1, #0
w3_stage2_param:
    ldrb r0, [r4, r1]
    cmp r0, #255
    strbne r0, [r3]
    add r3, r3, #2
    add r1, r1, #1
    cmp r1, #W3_FX_PARAMS
    blo w3_stage2_param
w3_stage2_out:
    mov r0, r6
    pop {r4-r7, lr}
    ldr pc, =0xC003ED98

w3_record:
    ldr r12, =W3_FX_RECORD
    bx r12
.pool
w3_state:
    .byte 0, 0, 0, 255
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .byte 0, 16, 0, 0
    .word 1
k_state:                        ; WASP KICK's (wasp_kick.s), here because the loader above reads it at power-on
    .word 0, 0, 0, 0, 0, 0

; Two units with a delay line (0x11, 0x12, 0x18) would share the part's buffer: they are refused behind each other.
; r0 = record, r1 = our unit -> r0 = 1 when its stage 2 is free and what stands on stage 1 bears a unit behind it. The bits are those units on
; stage 1: all that have a sound but the ring modulator (0x16), which goes silent with a second stage. This rests on BLECHTRIBE's
; stage2-memory (firmware/stage2-memory.json): without memory of its own a limiter or a filter behind Distortion crashed the DSP. Clobbers r1 to r3.
w3_fits:
    ldrb r2, [r0, #W3_FX_UNIT2]
    ldr r3, =W3_FX_UNIT1
    ldrb r3, [r0, r3]
    mov r0, #0
    cmp r2, #0
    cmpeq r1, #0
    moveq r0, #1
    bxeq lr
    cmp r2, #0
    bxne lr
    cmp r3, #31
    bxhi lr
    ldr r2, =0x13f87fe
    mov r2, r2, lsr r3
    and r0, r2, #1
    ldr r2, =0x1060000
    mov r3, r2, lsr r3
    mov r2, r2, lsr r1
    and r2, r2, r3
    tst r2, #1
    movne r0, #0
    bx lr

; r0 = part: its insert effect loaded again, as the firmware does it
w3_reload:
    push {r4, lr}
    mov r4, r0
    ldr r0, =W3_TEMPO_OBJ
    ldr r12, =W3_TEMPO
    blx r12
    cmp r0, #0
    bge w3_reload_go
    ldr r12, =W3_SEQ
    blx r12
    ldr r1, [r0, #0x318]
    mov r2, #10
    mul r0, r1, r2
w3_reload_go:
    mov r1, r0, lsl #16
    mov r1, r1, lsr #16
    mov r2, r1
    mov r1, r4
    ldr r0, =W3_FX_LOADED
    ldrb r0, [r0, r4, lsl #1]
    ldr r12, =W3_FX_LOAD
    blx r12
    pop {r4, pc}

; korg.file.frame(array, 102, setting): setting = on + part * 2 + accent * 32. Gives the part it had its own values back when that changes, and
; moves the 303's effect along. (array, 105, 0) shuts the firmware's value window, (array, 105, 1 + part + unit * 16) says whether that unit
; may stand behind the part's insert effect. (array, 106, place + value * 256) puts a byte into the state from W3_FX on (0 unit, 1 to 15 parameters,
; 16 SWEEP, 17 TIME, 18 RAND), place 255 loads the effect with them.
w3_glue:
    push {r4-r12, lr}
    ldr r4, =w3_state
    bl w3_owner
    mov r7, r0                  ; who had the effect: part + 1, or 0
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
    bhs w3_glue_fx
    cmp r0, #0
    beq w3_glue_back
    cmp r1, r3
    beq w3_glue_fx
w3_glue_back:
    push {r7}
    mov r0, r3
    mvn r6, #0
    bl w3_apply
    mov r0, #255
    strb r0, [r4, #W3_CHANGED]
    pop {r7}
w3_glue_fx:
    bl w3_owner
    mov r8, r0
    cmp r7, r8
    beq w3_glue_out
    subs r0, r7, #1
    blpl w3_reload
    subs r0, r8, #1
    blpl w3_reload
w3_glue_out:
    mov r0, #0
    mov r1, #ERR_OK
    pop {r4-r12, pc}

; -> r0 = the part that has our effect + 1, or 0. Clobbers r1.
w3_owner:
    ldrb r0, [r4, #W3_ON]
    ldrb r1, [r4, #W3_FX]
    cmp r0, #0
    cmpne r1, #0
    moveq r0, #0
    ldrbne r0, [r4, #W3_PART]
    addne r0, r0, #1
    bx lr

w3_put:
    push {r4-r12, lr}
    ldr r4, =w3_state
    and r0, r2, #255
    mov r1, r2, lsr #8
    cmp r0, #255
    beq w3_put_load
    cmp r0, #19
    bhs w3_glue_out
    add r0, r0, #W3_FX
    strb r1, [r4, r0]
    b w3_glue_out
w3_put_load:
    ldrb r0, [r4, #W3_ON]
    cmp r0, #0
    beq w3_glue_out
    ldrb r0, [r4, #W3_PART]
    bl w3_reload
    b w3_glue_out

w3_ask:
    push {r4-r12, lr}
    subs r2, r2, #1
    bmi w3_ask_window
    mov r7, r2, lsr #4          ; the unit asked about
    and r2, r2, #15
    ldr r0, =W3_FX_LOADED
    ldrb r0, [r0, r2, lsl #1]
    and r0, r0, #127
    bl w3_record
    mov r1, r7
    bl w3_fits
    b w3_ask_out
w3_ask_window:
    ldr r0, =W3_WINDOW
    ldr r0, [r0]
    cmp r0, #0
    cmnne r0, #1
    beq w3_ask_out
    ldr r0, [r0, #0x24]
    cmp r0, #0
    ldrne r12, =W3_WINDOW_SHUT
    blxne r12
    mov r0, #0
w3_ask_out:
    mov r1, #ERR_OK
    pop {r4-r12, pc}
.pool

w3_places:                      ; in the pattern's part, in the engine's part, the engine's number
    .byte 15, 0x25, 0x20, 0
    .byte 21, 0x2B, 0x25, 0
    .byte 24, 0x2E, 0x26, 0
    .byte 37, 0x37, 0x1B, 0
    .byte 13, 0x23, 0x1E, 0
w3_scratch:
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0
