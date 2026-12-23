; Nine more filter types for the parts, 17 to 25: GABBER, TRIBE and FRENCH, each as LPF, HPF and BPF. A type is one of the firmware's own
; filters (its template and DSP core, untouched) with a voice of its own: CUTOFF and RESONANCE run over a range that suits the style.
; Assembled by tools/filter_types.py into firmware/filter-types.json.
.equ OWN, 17                    ; the first of ours
.equ COUNT, 9
.org @CODE_AT@

; r0 = type -> r0 = the kind of filter (20 none), as the firmware's own function at 0xC0097744
type_kind:
    cmp r0, #25
    ldrls r3, =kinds
    ldrbls r0, [r3, r0]
    movhi r0, #20
    bx lr

; the same for the cost of a voice, at 0xC0097AA8
type_cost:
    cmp r0, #25
    ldrls r3, =kinds
    ldrbls r0, [r3, r0]
    movhi r0, #20
    b 0xC0095E3C

; the coefficients: r1 = type, r3 = cutoff, [sp] = resonance, both 0 to 0x7FFF
voice:
    sub r12, r1, #OWN
    cmp r12, #COUNT
    bhs voice_go
    push {r4, r5}
    ldr r4, =voices
    add r4, r4, r12, lsl #2
    ldrb r5, [r4]               ; cutoff: from, width
    ldrb r12, [r4, #1]
    mul r12, r3, r12
    mov r3, r12, lsr #7
    add r3, r3, r5, lsl #8
    ldrb r5, [r4, #2]           ; resonance: from, width
    ldrb r12, [r4, #3]
    ldr r4, [sp, #8]            ; the caller stored a halfword as a word
    mul r12, r4, r12
    mov r4, r12, lsr #7
    add r4, r4, r5, lsl #8
    str r4, [sp, #8]
    pop {r4, r5}
voice_go:
    push {r4, r5, r6, r7, r8, lr}   ; the instruction that stood there
    b 0xC0094A70

; r2 = type: its name for the display
type_name:
    sub r12, r2, #OWN
    cmp r12, #COUNT
    bhs name_theirs
    ldr r1, =names
    add r1, r1, r12, lsl #3
    add r1, r1, r12, lsl #2
    b 0xC00785AC
name_theirs:
    cmp r2, #16
    b 0xC00784DC
.pool

kinds:                          ; types 0 to 16 as in the firmware, then ours: MS20, MG or P5, Acid
    .byte 20, 1, 5, 2, 3, 4, 6, 7, 11, 9, 10, 12, 13, 17, 15, 16, 18
    .byte 5, 2, 6, 11, 9, 12, 17, 15, 18
    .align 4
voices:                         ; cutoff from, width, resonance from, width
@VOICES@
names:                          ; 12 bytes each
@NAMES@
