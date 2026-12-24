; The look of the menus: the WASP pages as a list with an inverted head and an inverted row, a band behind the title of the firmware's own
; pages, and two drawing calls for our apps. The list goes into the runtime's picture, which script_display_blit puts on the display each
; frame while M_DESC_ON is 1 (the page DESCRIPTION came that way first); a value popup of the firmware still goes before it.
.equ WM_ROWS, 5
.equ WM_TOP, 11
.equ WM_BAND_TOP, 15
.equ WM_BAND_ROWS, 15
.equ WM_DIV, 0xC00021FC

; r0 x, r1 y, r2 width, r3 height: turns the pixels of the picture over, cut off at the edges. Clobbers r0 to r3 and r12.
wm_invert:
    push {r4-r7, lr}
    ldr r4, =DISPLAY_FB
    add r2, r0, r2
    cmp r2, #128
    movhi r2, #128
    add r3, r1, r3
    cmp r3, #64
    movhi r3, #64
wm_invert_row:
    cmp r1, r3
    bhs wm_invert_out
    mov r5, r1, lsr #3
    add r5, r4, r5, lsl #7
    and r6, r1, #7
    mov r7, #1
    mov r6, r7, lsl r6
    mov r7, r0
wm_invert_pixel:
    cmp r7, r2
    bhs wm_invert_next
    ldrb r12, [r5, r7]
    eor r12, r12, r6
    strb r12, [r5, r7]
    add r7, r7, #1
    b wm_invert_pixel
wm_invert_next:
    add r1, r1, #1
    b wm_invert_row
wm_invert_out:
    pop {r4-r7, pc}
.pool

; the firmware's text field (PATTERN, PART, GLOBAL ...) has cleared its rows and written the title: the band behind it, on the display's own
; picture, each row one pixel shorter than the one above. With a straight end BLECHTRIBE's look would take it for a box and draw its outline.
; Stands at 0xC008552C, whose instruction it does last. r5 = the field, its title at +0x6C.
wm_title:
    push {r0-r4, r12, lr}
    ldrb r0, [r5, #0x6C]
    cmp r0, #0
    beq wm_title_out
    ldr r4, =SCRIPT_DISPLAY_RAM
    mov r1, #0
wm_title_row:
    add r2, r1, #WM_BAND_TOP
    mov r3, r2, lsr #3
    add r3, r4, r3, lsl #7
    and r2, r2, #7
    mov r12, #1
    mov r12, r12, lsl r2
    rsb r2, r1, #127
wm_title_pixel:
    ldrb r0, [r3, r2]
    eor r0, r0, r12
    strb r0, [r3, r2]
    subs r2, r2, #1
    bpl wm_title_pixel
    add r1, r1, #1
    cmp r1, #WM_BAND_ROWS
    blo wm_title_row
wm_title_out:
    pop {r0-r4, r12, lr}
    ldr r0, =0xC00E4EA0
    ldr pc, =0xC0085530
.pool
wm_title_end:

; r0 = text -> r0 = its length. Clobbers r1 and r2.
wm_len:
    mov r1, r0
    mov r0, #0
wm_len_go:
    ldrb r2, [r1, r0]
    cmp r2, #0
    addne r0, r0, #1
    bne wm_len_go
    bx lr

; r0 = value 0 to 99, r1 = place: writes it, r1 behind it. Clobbers r0, r2 and r3.
wm_num:
    mov r2, #0
wm_num_ten:
    cmp r0, #10
    subhs r0, r0, #10
    addhs r2, r2, #1
    bhs wm_num_ten
    cmp r2, #0
    addne r2, r2, #48
    strbne r2, [r1], #1
    add r0, r0, #48
    strb r0, [r1], #1
    bx lr

; from menu_show, behind menu_brw_fill: r5 = MENU_STATE. Draws the page on the levels 1, 2, 5 and 6; the others keep the firmware's look.
wm_frame:
    push {r4-r11, lr}
    sub sp, sp, #16
    mov r11, r5
    ldr r0, [r11, #M_LEVEL]
    cmp r0, #1
    cmpne r0, #2
    cmpne r0, #M_LEVEL_PLUGIN
    cmpne r0, #M_LEVEL_PSUB
    bne wm_frame_out
    ldrb r0, [r11, #M_DESC_ON]  ; menu_desc_frame has drawn DESCRIPTION: only its head turned over
    cmp r0, #1
    bne wm_page
    mov r0, #0
    mov r1, #0
    mov r2, #128
    mov r3, #11
    bl wm_invert
    b wm_frame_out
wm_page:
    bl display_clear
    ldr r0, [r11, #M_TABW]
    cmp r0, #0
    ldrne r4, [r0, #0x38]
    movne r5, #2
    movne r6, #1
    blne display_draw_text
    ldrb r0, [r11, #M_BRW_ON]
    cmp r0, #0
    bne wm_browser
    bl menu_page_count
    mov r9, r0                  ; r9 = the rows there are
    ldr r8, [r11, #M_PAGE]      ; r8 = the one chosen
    cmp r8, r9
    addhs r9, r8, #1
    subs r7, r8, #2             ; r7 = the first shown
    movmi r7, #0
    sub r0, r9, #WM_ROWS
    cmp r7, r0
    movgt r7, r0
    cmp r7, #0
    movlt r7, #0
    ldr r0, [r11, #M_STATUS]
    str r0, [sp, #12]
    mov r10, #0
wm_row:
    add r0, r7, r10
    cmp r0, r9
    bhs wm_rows_done
    str r0, [r11, #M_PAGE]
    cmp r0, r8
    ldreq r1, [sp, #12]         ; what a key did stands on its own row only
    movne r1, #0
    str r1, [r11, #M_STATUS]
    beq wm_row_text
    bl menu_kind
    cmp r0, #22                 ; the name of the picture and the description need the card: read only when chosen
    ldreq r4, =wm_splash
    beq wm_row_card
    cmp r0, #39
    bne wm_row_text
    ldr r4, =wm_desc
wm_row_card:
    bl wm_row_title
    ldr r4, =wm_more
    mov r5, #116
    bl display_draw_text
    b wm_row_next
wm_row_text:
    ldr r0, [r11, #M_PAGE]
    bl menu_texts
    add r4, r11, #M_TITLE
    bl wm_row_title
    add r0, r11, #M_VALUE
    bl wm_len
    mov r4, r0
    cmp r4, #0
    beq wm_row_press
    add r0, r11, #M_TITLE
    bl wm_len
    add r0, r0, r4
    cmp r0, #19
    bhi wm_row_long
    add r0, r4, r4, lsl #1
    rsb r5, r0, #61
    mov r5, r5, lsl #1          ; 122 - 6 * the length
    add r4, r11, #M_VALUE
    bl display_draw_text
    b wm_row_mark
wm_row_long:                    ; no room beside the title: under the list
    add r0, r7, r10
    cmp r0, r8
    bne wm_row_next
    add r4, r11, #M_VALUE
    bl wm_foot
    b wm_row_mark
wm_row_press:
    ldrb r0, [r11, #M_LINE3]
    cmp r0, #0x70               ; "press  [ Enter ]"
    bne wm_row_mark
    ldr r4, =wm_more
    mov r5, #116
    bl display_draw_text
    add r0, r7, r10
    cmp r0, r8
    ldreq r4, =wm_press
    bleq wm_foot
wm_row_mark:
    add r0, r7, r10
    cmp r0, r8
    bne wm_row_next
    mov r0, #0
    add r1, r10, r10, lsl #3
    add r1, r1, #WM_TOP
    mov r2, #124
    mov r3, #9
    bl wm_invert
wm_row_next:
    add r10, r10, #1
    cmp r10, #WM_ROWS
    blo wm_row
wm_rows_done:                   ; the state as it was, the texts of the page chosen
    str r8, [r11, #M_PAGE]
    ldr r0, [sp, #12]
    str r0, [r11, #M_STATUS]
    mov r0, r8
    bl menu_texts
    mov r0, r8                  ; ORIG under the list, as the badge of the firmware: the value is the one stored
    bl menu_kind
    bl menu_orig_flag
    cmp r0, #0
    beq wm_no_orig
    add r0, r11, #M_VALUE
    bl wm_len
    cmp r0, #15
    bhi wm_no_orig
    ldr r4, =wm_orig
    mov r5, #100
    mov r6, #57
    bl display_draw_text
wm_no_orig:
    mov r10, #WM_ROWS
    b wm_head
wm_browser:                     ; the plugins, or the pictures for the start: menu_brw_fill has put down three rows
    ldr r9, [r11, #M_BRW_N]
    ldr r8, [r11, #M_BRW_SEL]
    ldr r7, [r11, #M_BRW_TOP]
    cmp r0, #2
    ldreq r4, =str_brw_empty
    moveq r5, #28
    moveq r6, #30
    bleq display_draw_text
    ldrb r0, [r11, #M_BRW_ON]
    cmp r0, #2
    beq wm_browser_note
    mov r10, #0
wm_browser_row:
    add r4, r11, #M_BRW_ROWS
    add r4, r4, r10, lsl #4
    ldrb r0, [r4, #1]
    cmp r0, #0
    beq wm_browser_next
    ldrb r0, [r4], #1
    str r0, [sp]
    mov r0, #14
    mul r6, r10, r0
    add r6, r6, #WM_TOP+4
    mov r5, #4
    bl display_draw_text
    ldr r0, [sp]
    tst r0, #BRW_HOLLOW         ; a plugin that does not run
    ldrne r4, =str_off
    movne r5, #104
    blne display_draw_text
    add r0, r7, r10
    cmp r0, r8
    bne wm_browser_next
    mov r0, #0
    sub r1, r6, #3
    mov r2, #124
    mov r3, #13
    bl wm_invert
wm_browser_next:
    add r10, r10, #1
    cmp r10, #3
    blo wm_browser_row
wm_browser_note:
    add r4, r11, #M_BRW_NOTE
    bl wm_foot
    mov r10, #3
wm_head:                        ; r8 of r9, r10 on the screen from r7: the counter, the bar, the band
    cmp r9, #99
    bhi wm_band
    cmp r9, #0
    beq wm_band
    mov r1, sp
    add r0, r8, #1
    bl wm_num
    mov r0, #0x2F
    strb r0, [r1], #1
    mov r0, r9
    bl wm_num
    mov r0, #0
    strb r0, [r1]
    mov r0, sp
    bl wm_len
    add r0, r0, r0, lsl #1
    rsb r5, r0, #63
    mov r5, r5, lsl #1
    mov r4, sp
    mov r6, #1
    bl display_draw_text
    cmp r9, r10
    bls wm_band
    mov r0, #45
    mul r0, r7, r0
    mov r1, r9
    bl wm_div
    mov r5, r0
    mov r0, #45
    mul r0, r10, r0
    mov r1, r9
    bl wm_div
    add r3, r0, #1
    mov r0, #126
    add r1, r5, #WM_TOP
    mov r2, #2
    bl wm_invert
wm_band:
    mov r0, #0
    mov r1, #0
    mov r2, #128
    mov r3, #9
    bl wm_invert
    mov r0, #1
    strb r0, [r11, #M_DESC_ON]
    ldr r1, =HOOK_RUNTIME
    str r0, [r1, #SCRIPT_CONTROL_DISPLAY_ACTIVE]
wm_frame_out:
    add sp, sp, #16
    pop {r4-r11, pc}

wm_div:
    ldr r12, =WM_DIV
    bx r12

; r4 = text: on row r10 of the list
wm_row_title:
    push {lr}
    add r6, r10, r10, lsl #3
    add r6, r6, #WM_TOP+1
    mov r5, #4
    bl display_draw_text
    pop {pc}

; r4 = text: the line under the list. Keeps r6.
wm_foot:
    push {r6, lr}
    mov r5, #4
    mov r6, #57
    bl display_draw_text
    pop {r6, pc}
.pool

; korg.file.frame(array, 103, x + y * 2^7 + width * 2^13 + height * 2^21) turns a field over, (array, 104, x + y * 2^7 + value * 2^13) draws a
; dial of 13 x 13 pixels, value 0 to 127.
wm_glue:
    push {lr}
    bl display_gate
    pop {lr}
    bne display_denied
    push {r4-r8, lr}
    and r4, r2, #127
    mov r5, r2, lsr #7
    and r5, r5, #63
    mov r6, r2, lsr #13
    cmp r1, #104
    beq wm_dial
    mov r0, r4
    mov r1, r5
    and r2, r6, #255
    mov r3, r6, lsr #8
    and r3, r3, #63
    bl wm_invert
    pop {r4-r8, lr}
    b display_done
wm_dial:
    and r6, r6, #127
    mov r7, #0
wm_dial_ring:
    ldr r0, =wm_ring
    ldr r8, [r0, r7, lsl #2]
wm_dial_pixel:
    cmp r8, #0
    beq wm_dial_row
    rsb r1, r8, #0
    and r1, r1, r8              ; the lowest bit
    bic r8, r8, r1
    mov r0, r4
wm_dial_bit:
    movs r1, r1, lsr #1
    addne r0, r0, #1
    bne wm_dial_bit
    add r1, r5, r7
    mov r2, #1
    bl display_set_pixel
    b wm_dial_pixel
wm_dial_row:
    add r7, r7, #1
    cmp r7, #13
    blo wm_dial_ring
    mov r0, r6, lsl #5
    sub r0, r0, r6
    mov r0, r0, lsr #8          ; one of 16 places
    ldr r8, =wm_needle
    add r8, r8, r0, lsl #2
    mov r7, #4
wm_dial_needle:
    ldrb r1, [r8], #1
    and r0, r1, #15
    add r0, r4, r0
    add r1, r5, r1, lsr #4
    mov r2, #1
    bl display_set_pixel
    subs r7, r7, #1
    bne wm_dial_needle
    mov r0, r4
    add r0, r0, #6
    add r1, r5, #6
    mov r2, #1
    bl display_set_pixel
    pop {r4-r8, lr}
    b display_done
.pool
wm_more:
    .asciz ">"
wm_press:
    .asciz "PRESS ENTER"
wm_orig:
    .asciz "ORIG"
wm_desc:
    .asciz "DESCRIPTION"
wm_splash:
    .asciz "SPLASH IMPORT"
.align 4
wm_ring:
    .word 0x1f0, 0x60c, 0xc06, 0x802, 0x1001, 0x1001, 0x1001, 0x1001, 0x1001, 0x802, 0xc06, 0x404, 0x0
.align 4
wm_needle:
    .byte 0x75, 0x85, 0x84, 0x94, 0x75, 0x74, 0x83, 0x83, 0x65, 0x64, 0x73, 0x72, 0x65, 0x64, 0x63, 0x62, 0x65, 0x54, 0x53, 0x42, 0x55, 0x55, 0x44, 0x33, 0x56, 0x45, 0x35, 0x24, 0x56, 0x46, 0x36, 0x25, 0x56, 0x46, 0x36, 0x27, 0x56, 0x47, 0x37, 0x28, 0x57, 0x57, 0x48, 0x39, 0x67, 0x58, 0x59, 0x4a, 0x67, 0x68, 0x69, 0x6a, 0x67, 0x68, 0x79, 0x7a, 0x77, 0x78, 0x89, 0x89, 0x77, 0x87, 0x88, 0x98
.align 4
