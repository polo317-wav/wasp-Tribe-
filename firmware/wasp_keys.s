; The filter keys go on behind the firmware's own types: LPF, HPF and BPF lead from the last type of their family (Acid) to GABBER, TRIBE and
; FRENCH (types 17 to 25, firmware/filter_types.s), then to OFF. From one of these another filter key keeps the style. The LED of the key is
; lit for them as well. With SHIFT the keys are the firmware's.
.equ WK_OWN, 17                 ; GABBER LPF, TRIBE LPF, FRENCH LPF, then the three HPF, then the three BPF
.equ WK_COUNT, 9
.equ WK_PART, 0xC06B2428        ; the selected part
.equ WK_PATTERN_PTR, 0xC033E6A4
.equ PF_FILTER, 1               ; field of script_seq_set_part_value_glue
.equ S_KEY, 0                   ; 1 to 3: the key to act on in the next frame
.equ S_HELD, 1                  ; 1 to 3: a press was taken, its release is too
.equ S_FRAME, 2                 ; counts frames: the LED is lit again now and then, a change of part or pattern puts it out
.equ S_LED, 3                   ; the family whose LED is lit (3 none)

; -> r2 the selected part, r0 its filter type, or r0 = -1 while there is no pattern. Clobbers r3 and r12.
wk_type:
    ldr r3, =WK_PATTERN_PTR
    ldr r3, [r3]
    cmp r3, #0
    cmnne r3, #1
    mvneq r0, #0
    bxeq lr
    ldr r2, =WK_PART
    ldr r2, [r2]
    and r2, r2, #15
    mov r12, #0x330
    mul r12, r2, r12
    add r3, r3, r12
    add r3, r3, #0x800
    ldrb r0, [r3, #16]          ; the part's bytes begin at +4, the type is byte 12
    bx lr

; r0 = the panel message (type at +0x0C). 1: taken. Clobbers r0 to r3 and r12.
wasp_keys_input:
    push {r4-r7, lr}
    ldr r4, =wk_state
    ldrb r1, [r0, #0x0c]
    cmp r1, #0
    bne wk_pass
    ldrb r5, [r0, #0x0d]
    ldrb r6, [r0, #0x0e]
    cmp r5, #1                  ; STOP and TAP: BLECHTRIBE tells no plugin of a key while the menu is up, but TAP + STOP is to work there
    cmpne r5, #3                ; too, and a TAP let go there is not to count as held
    beq wk_menu
    sub r7, r5, #0x12           ; LPF 0x12, HPF 0x14, BPF 0x16
    tst r7, #1
    bne wk_pass
    mov r7, r7, lsr #1
    cmp r7, #3
    bhs wk_pass
    add r5, r7, #1
    cmp r6, #0
    bne wk_down
    ldrb r1, [r4, #S_HELD]
    cmp r1, r5
    bne wk_pass
    mov r1, #0
    strb r1, [r4, #S_HELD]
    b wk_take
wk_down:
    mov r1, #0
    strb r1, [r4, #S_HELD]
    ldr r1, =MENU_STATE+KP_SHIFT
    ldrb r1, [r1]
    cmp r1, #1
    beq wk_pass
    bl wk_type
    sub r1, r0, #WK_OWN
    cmp r1, #WK_COUNT
    blo wk_ours
    ldr r1, =wk_last
    ldrb r1, [r1, r7]
    cmp r1, r0
    bne wk_pass
    b wk_ours
wk_menu:
    ldr r1, =SCREEN_MANAGER
    ldr r1, [r1]
    cmp r1, #0
    cmnne r1, #1
    beq wk_pass
    ldr r1, [r1, #0x2c]
    cmp r1, #MENU_SCREEN
    bne wk_pass
    ldr r1, =MENU_STATE
    ldr r2, [r1, #M_ON]
    cmp r2, #1
    bne wk_menu_tell
    ldr r2, [r1, #M_LEVEL]
    cmp r2, #M_LEVEL_BLECHY     ; there the runtime tells them itself
    beq wk_pass
wk_menu_tell:
    cmp r6, #0
    moveq r0, #EV_BUTTON_RELEASE
    movne r0, #EV_BUTTON_PRESS
    mov r1, r5
    mov r2, #0
    mov r3, #0
    push {r0-r3}
    ldr r0, =HOOK_RUNTIME
    mov r1, sp
    bl script_ring_post
    add sp, sp, #16
    b wk_pass
wk_ours:
    strb r5, [r4, #S_KEY]
    strb r5, [r4, #S_HELD]
wk_take:
    mov r0, #1
    pop {r4-r7, pc}
wk_pass:
    mov r0, #0
    pop {r4-r7, pc}
.pool

; From the frame hook (UI task).
wasp_keys_frame:
    push {r4-r8, lr}
    ldr r4, =wk_state
    bl wk_type
    cmp r0, #0
    blt wk_frame_out
    ldrb r5, [r4, #S_KEY]
    cmp r5, #0
    beq wk_led
    mov r1, #0
    strb r1, [r4, #S_KEY]
    sub r5, r5, #1              ; r5 = the key's family
    add r6, r5, r5, lsl #1
    add r6, r6, #WK_OWN         ; r6 = its GABBER
    subs r7, r0, #WK_OWN
    blt wk_set                  ; from the family's last own type
    mov r8, #0                  ; r7 = style, r8 = the family that is on
wk_split:
    cmp r7, #3
    subge r7, r7, #3
    addge r8, r8, #1
    bge wk_split
    cmp r8, r5
    addeq r7, r7, #1
    add r6, r6, r7
    cmp r7, #3
    moveq r6, #0                ; behind FRENCH: OFF
wk_set:
    mov r0, r2
    mov r1, #PF_FILTER
    mov r2, r6
    bl script_seq_set_part_value_glue
    bl wk_type
wk_led:                         ; only for our types: the firmware lights the keys of its own
    sub r7, r0, #WK_OWN
    mov r8, #3
    cmp r7, #WK_COUNT
    bhs wk_led_want
    mov r8, #0
wk_led_family:
    cmp r7, #3
    subge r7, r7, #3
    addge r8, r8, #1
    bge wk_led_family
wk_led_want:
    mov r6, r0
    ldrb r0, [r4, #S_LED]
    cmp r0, r8
    bne wk_led_change
    ldrb r1, [r4, #S_FRAME]
    add r1, r1, #1
    ands r1, r1, #7
    strb r1, [r4, #S_FRAME]
    beq wk_led_on
    b wk_frame_out
wk_led_change:
    cmp r0, #3
    bhs wk_led_on
    sub r1, r6, #1              ; ours goes dark, unless the firmware just lit a key for a type of its own
    cmp r1, #16
    blo wk_led_on
    add r0, r0, #0x0C
    mov r1, #0
    bl script_led_try_send
    cmp r0, #0
    beq wk_frame_out
wk_led_on:
    cmp r8, #3
    bhs wk_led_noted
    add r0, r8, #0x0C
    mov r1, #255
    bl script_led_try_send
    cmp r0, #0
    beq wk_frame_out
wk_led_noted:
    strb r8, [r4, #S_LED]
wk_frame_out:
    pop {r4-r8, pc}
.pool

wk_state:
    .byte 0, 0, 0, 3
wk_last:                        ; the last own type of LPF, HPF and BPF
    .byte 6, 11, 16, 0
