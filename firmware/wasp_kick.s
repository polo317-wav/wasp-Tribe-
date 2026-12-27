; WASP KICK: what the page (firmware/kick.js) cannot do itself. The kick part carries modulation type 8 (index 7), whose record in RAM becomes
; ours while the kick is on: a fast envelope on pitch and level, and MOD 2 beside it. Its effect sits on the second stage of the part's insert
; effect, by the same way as WASP 303's (w3_stage2 in wasp_303.s asks here). No preset of the firmware and no pattern is changed here.
.equ K_ON, 0
.equ K_PART, 1
.equ K_KEPT, 2                  ; 1: k_was holds the firmware's own record
.equ K_FX, 4                    ; the unit (0 none), its first fifteen parameters (255: as Korg's record has it)
.equ K_FX_SIZE, 16
.equ K_PRE, 20                  ; what the part had before the kick: modulation type + 1 (0: not known), depth, speed
.equ K_TYPE, 7
.equ K_RECORD, 0x26C            ; 7 * 0x58 + 4: the firmware's record starts four bytes into the window FX_MODS names
.equ K_RECORD_SIZE, 0x58

; korg.file.frame(array, 107, place + value * 256): place 0 on, 1 part, 2 the unit, 3 to 17 its parameters, 18 to 20 K_PRE. 254 -> the part of a running
; WASP 303 + 1, or 0. 253 -> K_ON as it is here. 255 loads the insert effect of the part `value` again.
k_put:
    push {r4-r12, lr}
    and r0, r2, #255
    mov r1, r2, lsr #8
    cmp r0, #255
    beq k_put_load
    cmp r0, #254
    beq k_put_303
    cmp r0, #253
    ldreq r4, =k_state
    ldrbeq r0, [r4, #K_ON]
    beq k_put_done
    cmp r0, #K_FX_SIZE+2+3
    bhs k_put_out
    ldr r4, =k_state
    cmp r0, #2
    addhs r0, r0, #K_FX-2
    strb r1, [r4, r0]
k_put_out:
    mov r0, #0
    b k_put_done
k_put_load:
    and r0, r1, #15
    bl w3_reload
    b k_put_out
k_put_303:
    ldr r4, =w3_state
    ldrb r0, [r4, #W3_ON]
    cmp r0, #0
    ldrbne r0, [r4, #W3_PART]
    addne r0, r0, #1
k_put_done:
    mov r1, #ERR_OK
    pop {r4-r12, pc}

; korg.file.frame(array, 108, 0): the array's first 88 slots become the record of our modulation type. (array, 109, 0) puts the firmware's back.
k_mod:
    push {r4-r7, lr}
    ldr r4, =FX_MODS
    ldr r5, =K_RECORD
    add r4, r4, r5
    ldr r5, =k_state
    ldr r6, =k_was
    ldrb r7, [r5, #K_KEPT]
    cmp r1, #109
    beq k_mod_back
    mov r3, r0, lsr #16
    cmp r3, #K_RECORD_SIZE
    blo k_mod_out
    cmp r7, #0
    bne k_mod_ours
    mov r3, #0
k_mod_keep:
    ldrb r2, [r4, r3]
    strb r2, [r6, r3]
    add r3, r3, #1
    cmp r3, #K_RECORD_SIZE
    blo k_mod_keep
    mov r2, #1
    strb r2, [r5, #K_KEPT]
k_mod_ours:
    ldr r6, =HOOK_RUNTIME
    ldr r6, [r6, #RT_ENTRY]
    ldr r6, [r6, #SCRIPT_ENTRY_VARS]
    mov r3, r0, lsl #16
    add r6, r6, r3, lsr #14
    mov r3, #0
k_mod_slot:
    ldr r2, [r6], #4
    strb r2, [r4, r3]
    add r3, r3, #1
    cmp r3, #K_RECORD_SIZE
    blo k_mod_slot
    b k_mod_out
k_mod_back:
    cmp r7, #0
    beq k_mod_out
    mov r3, #0
k_mod_theirs:
    ldrb r2, [r6, r3]
    strb r2, [r4, r3]
    add r3, r3, #1
    cmp r3, #K_RECORD_SIZE
    blo k_mod_theirs
    mov r2, #0
    strb r2, [r5, #K_KEPT]
k_mod_out:
    mov r0, #0
    mov r1, #ERR_OK
    pop {r4-r7, pc}
.pool
; Presents the firmware's own record where the card's export reads it, and ours again behind it. Clobbers r0 to r3, r12.
k_swap:
    ldr r0, =k_state
    ldrb r0, [r0, #K_KEPT]
    cmp r0, #0
    bxeq lr
    ldr r0, =FX_MODS
    ldr r1, =K_RECORD
    add r0, r0, r1
    ldr r1, =k_was
    mov r2, #K_RECORD_SIZE
k_swap_byte:
    ldrb r3, [r0]
    ldrb r12, [r1]
    strb r12, [r0], #1
    strb r3, [r1], #1
    subs r2, r2, #1
    bne k_swap_byte
    bx lr

; EXPORT ALL EFFECTS (script_menu.s calls it here): modulation 8 goes to the card as the firmware has it, not as our kick.
k_export_fx:
    push {r4, lr}
    bl k_swap
    bl menu_export_fx
    bl k_swap
    pop {r4, pc}
.pool
k_was:
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0
; a scratch record of its own: the loader may still read the 303's while the kick's is made
k_scratch:
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0
