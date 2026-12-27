; When one of our own pages breaks off. Too little time (TIME) is no fault of the page: what it was at is dropped, it is counted and goes on
; with the next frame, unless that happens frame after frame. Anything else stops the page as BLECHTRIBE does it, but the part it had goes
; back to its own sound, the display says what to do, and opening the page again starts it anew.
.equ WG_TIME, 7                 ; SCRIPT error TIME
.equ WG_RUN, 25                 ; so many drops close together stop a page after all
.equ WG_NEAR, 3                 ; frames between two drops that count as close
.equ WG_PAGES, 5                ; the wasp, WASP 303, EUCLID, WASP KICK, WASP INFO
; wg_state, 8 words a page: drops, stops, the frame of the last drop, drops in a row, the last stop's error, its event and its line, one free
.equ WG_DROPS, 0
.equ WG_STOPS, 4
.equ WG_LAST, 8
.equ WG_ROW, 12
.equ WG_ERROR, 16
.equ WG_EVENT, 20
.equ WG_LINE, 24
.equ WG_MOD_TYPE, 5             ; fields of script_seq_set_part_value_glue
.equ WG_MOD_SPEED, 6
.equ WG_MOD_DEPTH, 7
.equ WG_UTILITY, 15             ; DATA UTILITY's list; its screen keeps the row at +0x20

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
    ldr r1, =wg_newest
    str r7, [r1]
    bl wg_let_go
    mov r0, #0
wg_done:
    pop {r4-r7, pc}
.pool

; r0 = a page's number -> r5 = its entry, or 0. Clobbers r1 to r3.
wg_entry:
    ldr r1, =wg_blocks
    ldr r1, [r1, r0, lsl #2]
    ldr r2, =HOOK_RUNTIME
    ldr r5, [r2, #RT_HEAD]
wg_entry_next:
    cmp r5, #0
    bxeq lr
    ldr r3, [r5, #SCRIPT_ENTRY_BLOB]
    cmp r3, r1
    bxeq lr
    ldr r5, [r5, #SCRIPT_ENTRY_NEXT]
    b wg_entry_next

; korg.file.frame(array, 100, page * 16 + what): 0 its longest handler in tenths of a millisecond, 1 drops, 2 stops, 3 the last stop's error,
; 4 its event, 5 its line, 6 whether it runs, 7 the page that stopped last.
wg_ask:
    push {r4-r7, lr}
    and r4, r2, #15
    mov r0, r2, lsr #4
    cmp r0, #WG_PAGES
    movhs r0, #0
    mov r7, r0
    cmp r4, #7
    ldreq r0, =wg_newest
    ldreq r0, [r0]
    beq wg_ask_done
    bl wg_entry
    ldr r6, =wg_state
    add r6, r6, r7, lsl #5
    cmp r5, #0
    moveq r0, #0
    beq wg_ask_done
    cmp r4, #6
    beq wg_ask_runs
    cmp r4, #0
    beq wg_ask_ticks
    cmp r4, #1
    ldreq r0, [r6, #WG_DROPS]
    cmp r4, #2
    ldreq r0, [r6, #WG_STOPS]
    cmp r4, #3
    ldreq r0, [r6, #WG_ERROR]
    cmp r4, #4
    ldreq r0, [r6, #WG_EVENT]
    cmp r4, #5
    ldreq r0, [r6, #WG_LINE]
    b wg_ask_done
wg_ask_runs:
    ldr r0, [r5, #SCRIPT_ENTRY_STATE]
    cmp r0, #SCRIPT_STATE_ARMED
    movne r0, #0
    moveq r0, #1
    b wg_ask_done
wg_ask_ticks:
    add r1, r5, #SCRIPT_ENTRY_MAX_EVENT_TICKS
    add r2, r5, #SCRIPT_ENTRY_READY_SENT    ; the word behind the last event
    mov r0, #0
wg_ask_next:
    ldr r3, [r1], #4
    cmp r3, r0
    movhi r0, r3
    cmp r1, r2
    blo wg_ask_next
    ldr r1, =15000                          ; 150 MHz
    ldr r12, =W3_DIV
    blx r12
wg_ask_done:
    mov r1, #ERR_OK
    pop {r4-r7, pc}
.pool

; r7 = page: what it had taken goes back before it stops. Clobbers r0 to r3, r6 and r12.
wg_let_go:
    push {lr}
    cmp r7, #1
    bne wg_let_kick
    ldr r2, =w3_state           ; WASP 303: off, its part has its own values and effect again
    ldrb r2, [r2, #W3_PART]
    mov r2, r2, lsl #1
    bl w3_glue
wg_let_kick:
    cmp r7, #3
    popne {pc}
    ldr r6, =k_state            ; WASP KICK: the firmware's modulation back, the effect out
    ldrb r1, [r6, #K_ON]
    cmp r1, #0
    popeq {pc}
    mov r1, #0
    strb r1, [r6, #K_ON]
    mov r0, #0
    mov r1, #109
    bl k_mod
    ldr r6, =k_state
    ldr r0, =WK_PATTERN_PTR     ; the part's own modulation: only while it still carries ours
    ldr r0, [r0]
    cmp r0, #0
    beq wg_let_effect
    ldrb r1, [r6, #K_PART]
    mov r2, #0x330
    mul r3, r1, r2
    add r0, r0, r3
    add r0, r0, #0x800
    ldrb r0, [r0, #4+16]
    cmp r0, #K_TYPE
    bne wg_let_effect
    ldrb r2, [r6, #K_PRE]
    subs r2, r2, #1
    movlt r2, #0
    mov r0, r1
    mov r1, #WG_MOD_TYPE
    bl script_seq_set_part_value_glue
    ldrb r0, [r6, #K_PART]
    mov r1, #WG_MOD_DEPTH
    ldrb r2, [r6, #K_PRE+1]
    ldrb r3, [r6, #K_PRE]
    cmp r3, #0
    moveq r2, #0
    bl script_seq_set_part_value_glue
    ldrb r2, [r6, #K_PRE]
    cmp r2, #0
    beq wg_let_effect
    ldrb r0, [r6, #K_PART]
    mov r1, #WG_MOD_SPEED
    ldrb r2, [r6, #K_PRE+2]
    bl script_seq_set_part_value_glue
wg_let_effect:
    ldr r6, =k_state
    ldrb r0, [r6, #K_PART]
    bl w3_reload
    pop {pc}
.pool

; korg.file.frame(array, 101, what + value * 16): 0 page `value` off, 1 on again, 2 all measurements from the start, 3 opens page `value`,
; 4 closes the open one, 5 the main dial left (0) or right (1) as an event for the pages only, 6 key `value` the same way, 7 its release, 8 the firmware's screen `value`,
; 9 the list DATA UTILITY, if it is up, back to its first row.
wg_do:
    push {r4-r7, lr}
    sub sp, sp, #16
    and r4, r2, #15
    mov r7, r2, lsr #4
    cmp r4, #4
    beq wg_do_close
    cmp r4, #5
    beq wg_do_dial
    cmp r4, #6
    cmpne r4, #7
    beq wg_do_key
    cmp r4, #2
    beq wg_do_reset
    cmp r4, #8
    beq wg_do_screen
    cmp r4, #9
    beq wg_do_first
    cmp r7, #WG_PAGES
    bhs wg_do_done
    mov r0, r7
    cmp r4, #3
    beq wg_do_open
    bl wg_entry
    cmp r5, #0
    beq wg_do_done
    ldr r0, [r5, #SCRIPT_ENTRY_STATE]
    cmp r4, #1
    beq wg_do_on
    cmp r0, #SCRIPT_STATE_LOADED
    beq wg_do_done
    bl wg_let_go
    ldr r0, =APP_STATE
    ldr r0, [r0, #SCRIPT_APPS_OPEN]
    cmp r0, r5
    bleq script_app_close
    mov r0, #SCRIPT_STATE_LOADED
    str r0, [r5, #SCRIPT_ENTRY_STATE]
    b wg_do_done
wg_do_on:
    cmp r0, #SCRIPT_STATE_LOADED
    bne wg_do_done
    mov r0, #SCRIPT_STATE_ARMED
    str r0, [r5, #SCRIPT_ENTRY_STATE]
    mov r0, #0
    str r0, [r5, #SCRIPT_ENTRY_HOLDS]
    str r0, [r5, #SCRIPT_ENTRY_HOLDS+4]
    str r0, [r5, #SCRIPT_ENTRY_HOLDS+8]
    ldr r1, [r5, #SCRIPT_ENTRY_HOLDS+12]
    mvn r2, #1
    and r1, r1, r2
    str r1, [r5, #SCRIPT_ENTRY_HOLDS+12]
    ldr r2, =WK_PART            ; it hears of its part again: WASP 303 takes its part and its knob back with that
    ldr r2, [r2]
    and r1, r2, #15
    mov r2, #0
    mov r0, #EV_PART_CHANGE
    b wg_do_post
wg_do_first:
    ldr r1, =SCREEN_MANAGER
    ldr r1, [r1]
    cmp r1, #0
    cmnne r1, #1
    beq wg_do_done
    ldr r0, [r1, #0x2c]
    cmp r0, #WG_UTILITY
    ldreq r1, [r1, #0x20]
    moveq r0, #0
    streq r0, [r1, #0x20]
    b wg_do_done
wg_do_open:
    bl script_app_open
    b wg_do_done
wg_do_close:
    bl script_app_close
    b wg_do_done
wg_do_reset:
    mov r7, #0
wg_do_reset_page:
    mov r0, r7
    bl wg_entry
    cmp r5, #0
    beq wg_do_reset_next
    add r1, r5, #SCRIPT_ENTRY_MAX_EVENT_TICKS
    add r2, r5, #SCRIPT_ENTRY_READY_SENT
    mov r0, #0
wg_do_reset_word:
    str r0, [r1], #4
    cmp r1, r2
    blo wg_do_reset_word
    ldr r6, =wg_state
    add r6, r6, r7, lsl #5
    str r0, [r6, #WG_DROPS]
    str r0, [r6, #WG_STOPS]
wg_do_reset_next:
    add r7, r7, #1
    cmp r7, #WG_PAGES
    blo wg_do_reset_page
    b wg_do_done
wg_do_screen:
    mov r0, r7
    mov r1, #0
    ldr r12, =SWITCH_SCREEN
    blx r12
    b wg_do_done
wg_do_dial:
    mov r0, #EV_ENCODER
    mov r1, #0
    cmp r7, #0
    mvneq r2, #0
    movne r2, #1
    b wg_do_post
wg_do_key:
    cmp r4, #7
    mov r0, #EV_BUTTON_PRESS
    moveq r0, #EV_BUTTON_RELEASE
    mov r1, r7
    mov r2, #0
wg_do_post:
    str r0, [sp]
    str r1, [sp, #4]
    str r2, [sp, #8]
    mov r0, #0
    str r0, [sp, #12]
    ldr r0, =HOOK_RUNTIME
    mov r1, sp
    bl script_ring_post
wg_do_done:
    add sp, sp, #16
    mov r0, #0
    mov r1, #ERR_OK
    pop {r4-r7, pc}
.pool
wg_newest:
    .word 0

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
    ldr r1, [r5, #SCRIPT_ENTRY_HOLDS+12]    ; the pads it may have held; the other bits of that word stay (HD_QUIET)
    mvn r2, #1
    and r1, r1, r2
    str r1, [r5, #SCRIPT_ENTRY_HOLDS+12]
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
    .word BLECHY_BLOCK, WASP_BLOCK, EUCLID_BLOCK, KICK_BLOCK, INFO_BLOCK
wg_state:
    .word 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0
    .word 0, 0, 0, 0, 0, 0, 0, 0

; From the frame hook (the display's task). AUTO SAVE of the BLECH menu: autosave_leave runs in whatever task changes the screen, which is the
; panel's when SHIFT and a pad leave the menu. Writing the card there while this task writes the pages' values stopped the device
; ("SDCardDriver.cpp line 465"). So it only notes that the menu was left (byte 0) or entered (byte 1), and the work is done here.
; PATTERN CONFIRM switched off while the pattern switch still held its browse in STOP (S_STOPPED): its sync_hook kept every later choice from
; loading, and PLAY waited for that load for good. Off ends the browse.
wasp_leave_frame:
    push {r4-r6, lr}
    ldr r0, =PS_SETTING
    ldr r1, [r0]
    tst r1, #1                  ; never written (FFFFFFFF) or 1 is on
    moveq r1, #0
    streq r1, [r0, #4]          ; S_STOPPED
    ldr r6, =wl_state
    ldr r4, =MENU_STATE
    ldrb r0, [r6]
    cmp r0, #0
    beq wl_entered
    mov r0, #0
    strb r0, [r6]
    bl menu_settings_crc
    ldr r1, [r4, #M_SNAP]
    cmp r0, r1
    beq wl_entered
    ldr r5, [r4, #M_STATUS]     ; silent: the page shows no status for a save it did not ask for
    bl menu_settings_save       ; without a card into the flash (M_STATUS 0x45)
    ldr r0, [r4, #M_STATUS]
    cmp r0, #1
    cmpne r0, #0x45
    streq r5, [r4, #M_STATUS]
wl_entered:
    ldrb r0, [r6, #1]
    cmp r0, #0
    beq wl_out
    mov r0, #0
    strb r0, [r6, #1]
    bl menu_settings_crc
    str r0, [r4, #M_SNAP]
wl_out:
    pop {r4-r6, pc}
.pool
wl_state:
    .word 0
