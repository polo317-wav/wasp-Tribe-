; When one of our own pages breaks off. Too little time (TIME) is no fault of the page: what it was at is dropped, it is counted and goes on
; with the next frame, unless that happens frame after frame. Anything else stops the page as BLECHTRIBE does it, but the part it had goes
; back to its own sound, the display says what to do, and opening the page again starts it anew.
.equ WG_TIME, 7                 ; SCRIPT error TIME
.equ WG_RUN, 25                 ; so many drops close together stop a page after all
.equ WG_NEAR, 3                 ; frames between two drops that count as close
.equ WG_PAGES, 5                ; the wasp, WASP 303, EUCLID, WASP KICK, one more
; wg_state, 8 words a page: drops, stops, the frame of the last drop, drops in a row, the last stop's error, its event and its line, one free
.equ WG_DROPS, 0
.equ WG_STOPS, 4
.equ WG_LAST, 8
.equ WG_ROW, 12
.equ WG_ERROR, 16
.equ WG_EVENT, 20
.equ WG_LINE, 24

; r5 = entry -> r0 = its place in wg_state, or -1 for a plugin of the card. Clobbers r1 to r3.
wg_page:
    ldr r1, [r5, #SCRIPT_ENTRY_BLOB]
    ldr r2, =wg_blocks
    mov r0, #0
wg_page_next:
    ldr r3, [r2, r0, lsl #2]
    cmp r3, r1
    bxeq lr
    add r0, r0, #1
    cmp r0, #WG_PAGES
    blo wg_page_next
    mvn r0, #0
    bx lr

; From the frame hook, r4 = runtime, r5 = the entry whose handler has just failed. -> r0 = 1: it goes on, 0: it stays stopped.
wasp_guard:
    push {r4-r7, lr}
    bl wg_page
    cmp r0, #0
    movlt r0, #0
    blt wg_done
    mov r7, r0
    ldr r6, =wg_state
    add r6, r6, r7, lsl #5
    ldr r1, [r5, #SCRIPT_ENTRY_FAULT]
    cmp r1, #WG_TIME
    bne wg_stop
    ldr r1, [r6, #WG_DROPS]
    add r1, r1, #1
    str r1, [r6, #WG_DROPS]
    ldr r1, [r4, #RT_FRAMES]
    ldr r2, [r6, #WG_LAST]
    str r1, [r6, #WG_LAST]
    sub r2, r1, r2
    ldr r0, [r6, #WG_ROW]
    cmp r2, #WG_NEAR
    movhi r0, #0
    add r0, r0, #1
    str r0, [r6, #WG_ROW]
    cmp r0, #WG_RUN
    bhs wg_stop
    mov r1, #SCRIPT_STATE_ARMED
    str r1, [r5, #SCRIPT_ENTRY_STATE]
    mov r0, #1
    b wg_done
wg_stop:
    ldr r1, [r6, #WG_STOPS]
    add r1, r1, #1
    str r1, [r6, #WG_STOPS]
    ldr r1, [r5, #SCRIPT_ENTRY_FAULT]
    str r1, [r6, #WG_ERROR]
    ldr r1, [r5, #SCRIPT_ENTRY_EVENT]
    str r1, [r6, #WG_EVENT]
    ldr r1, [r5, #SCRIPT_ENTRY_LINE]
    str r1, [r6, #WG_LINE]
    mov r1, #0
    str r1, [r6, #WG_ROW]
    cmp r7, #1
    bne wg_stop_kick
    ldr r2, =w3_state           ; WASP 303: off, its part has its own values and effect again
    ldrb r2, [r2, #W3_PART]
    mov r2, r2, lsl #1
    bl w3_glue
wg_stop_kick:
    cmp r7, #3
    bne wg_stopped
    ldr r6, =k_state            ; WASP KICK: the firmware's modulation back, the effect out
    ldrb r1, [r6, #K_ON]
    cmp r1, #0
    beq wg_stopped
    mov r1, #0
    strb r1, [r6, #K_ON]
    mov r0, #0
    mov r1, #109
    bl k_mod
    ldrb r0, [r6, #K_PART]
    bl w3_reload
wg_stopped:
    mov r0, #0
wg_done:
    pop {r4-r7, pc}
.pool

; From script_app_open, r5 = the entry chosen, not running -> r0 = 1: one of ours that had stopped, it runs again. Clobbers r1 to r3.
wg_again:
    push {lr}
    ldr r1, [r5, #SCRIPT_ENTRY_STATE]
    cmp r1, #SCRIPT_STATE_DISABLED
    movne r0, #0
    popne {pc}
    bl wg_page
    cmp r0, #0
    movlt r0, #0
    poplt {pc}
    mov r1, #SCRIPT_STATE_ARMED
    str r1, [r5, #SCRIPT_ENTRY_STATE]
    mov r1, #0
    str r1, [r5, #SCRIPT_ENTRY_FAULT]
    str r1, [r5, #SCRIPT_ENTRY_HOLDS+12]    ; the pads it may have held
    mov r0, #1
    pop {pc}

; From script_display_fault, r7 = the entry: what to do now, under the name, the line and the error.
wg_words:
    push {r5, lr}
    mov r5, r7
    bl wg_page
    pop {r5, lr}
    cmp r0, #0
    bxlt lr
    push {r4-r7, lr}
    ldr r4, =wg_text1
    mov r5, #4
    mov r6, #34
    bl display_draw_text
    ldr r4, =wg_text2
    mov r5, #4
    mov r6, #44
    bl display_draw_text
    ldr r4, =wg_text3
    mov r5, #4
    mov r6, #54
    bl display_draw_text
    pop {r4-r7, pc}
.pool
wg_text1:
    .asciz "SEITE IST AUS."
wg_text2:
    .asciz "EXIT, DANN DIE SEITE"
wg_text3:
    .asciz "NEU OEFFNEN"
.align 4
wg_blocks:
    .word BLECHY_BLOCK, WASP_BLOCK, EUCLID_BLOCK, KICK_BLOCK, 1
wg_state:
    .word 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0
