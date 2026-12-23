; The folders of Wasptribe: MENU on the main screen shows nine of them (tools/folders.py draws the page). The dial and EDIT move, MENU opens
; the menu of the firmware behind the folder, EXIT goes back. The firmware's own MENU returns to the menu it was in last and keeps its number
; at +0x60 of the screen manager (0xC006E930): ENTER writes the folder's number there and lets the key through.
.equ FOLDER_COUNT, 9
.equ FOLDER_LAST_MENU, 0x60
.equ FOLDER_SHIFT, 0x0A

; r0 = the panel message (type at +0x0C). 1: taken. Clobbers r0 to r3.
folder_input:
    push {r4-r7, lr}
    mov r7, r0
    ldr r4, =folder_state
    ldr r1, =MENU_STATE
    ldr r2, [r1, #M_ON]
    cmp r2, #1
    bne folder_pass
    ldrb r5, [r7, #0x0c]
    ldrb r6, [r7, #0x0d]
    cmp r5, #0
    bne folder_not_key
    cmp r6, #FOLDER_SHIFT
    ldrbeq r2, [r7, #0x0e]
    strbeq r2, [r4, #2]
    beq folder_pass
folder_not_key:
    ldrb r2, [r4]
    cmp r2, #0
    bne folder_open
    ; closed: only MENU pressed on the plain main screen opens it
    cmp r5, #0
    cmpeq r6, #0x09
    bne folder_pass
    ldrb r2, [r7, #0x0e]
    cmp r2, #0
    beq folder_pass
    ldrb r2, [r4, #2]
    cmp r2, #0
    bne folder_pass
    ldr r2, [r1, #M_FL]
    tst r2, #FL_ASK
    bne folder_pass
    ldr r2, =APP_STATE
    ldr r2, [r2]
    cmp r2, #0
    bne folder_pass
    ldr r2, =SCREEN_MANAGER
    ldr r2, [r2]
    ldr r3, [r2, #0x2c]
    cmp r3, #1
    bne folder_pass
    ldr r3, [r2, #0x24]
    cmp r3, #0
    bne folder_pass
    ldr r2, [r2, #FOLDER_LAST_MENU]   ; the dial starts on the menu that was open last: MENU twice goes back there
    ldr r3, =folder_screens
    mov r5, #FOLDER_COUNT
folder_find:
    subs r5, r5, #1
    beq folder_found
    ldrb r6, [r3, r5]
    cmp r6, r2
    bne folder_find
folder_found:
    strb r5, [r4, #1]
    mov r2, #1
    strb r2, [r4]
    b folder_take
folder_open:
    cmp r5, #1                  ; the main dial moves by one, however fast
    bne folder_open_key
    cmp r6, #0
    bne folder_pass
    ldrb r2, [r7, #0x0f]
    movs r2, r2, lsl #24
    beq folder_take
    movpl r3, #1
    mvnmi r3, #0
    b folder_move
folder_open_key:
    cmp r5, #0
    bne folder_pass             ; pads, knobs and the touchpad play on
    ldrb r2, [r7, #0x0e]
    mov r3, #0
    cmp r6, #0x08               ; EDIT back and on
    mvneq r3, #0
    cmp r6, #0x0C
    moveq r3, #1
    cmp r6, #0x0B               ; PART back and on: a row up, a row down
    mvneq r3, #2
    cmp r6, #0x0F
    moveq r3, #3
    cmp r3, #0
    beq folder_open_other
    cmp r2, #0
    beq folder_take
folder_move:
    ldrb r2, [r4, #1]
    add r2, r2, r3
    cmp r2, #0
    addlt r2, r2, #FOLDER_COUNT
    cmp r2, #FOLDER_COUNT
    subge r2, r2, #FOLDER_COUNT
    strb r2, [r4, #1]
    b folder_take
folder_open_other:
    cmp r6, #0x0D
    beq folder_exit
    cmp r6, #0x0E               ; WRITE belongs to the main screen
    beq folder_take
    cmp r6, #0x09
    bne folder_pass
    cmp r2, #0
    beq folder_take
    ldrb r2, [r4, #1]
    ldr r3, =folder_screens
    ldrb r3, [r3, r2]
    ldr r2, =SCREEN_MANAGER
    ldr r2, [r2]
    ldr r5, [r2, #FOLDER_LAST_MENU]
    str r3, [r2, #FOLDER_LAST_MENU]
    cmp r3, #MENU_SCREEN        ; WASP from another menu: its first page, not where it was left
    cmpeq r5, r3
    beq folder_same
    cmp r3, #MENU_SCREEN
    moveq r2, #0
    streq r2, [r1, #M_LEVEL]
folder_same:
    mov r2, #0
    strb r2, [r4]
    b folder_pass
folder_exit:
    cmp r2, #0
    beq folder_take
    mov r2, #0
    strb r2, [r4]
    ldr r1, =UI_REDRAW
    mov r2, #1
    strb r2, [r1]
folder_take:
    mov r0, #1
    pop {r4-r7, pc}
folder_pass:
    mov r0, #0
    pop {r4-r7, pc}
.pool

; From the frame hook (UI task): draws the page over the main screen while it is open, closes it when another screen came.
folder_frame:
    push {r4-r8, lr}
    ldr r4, =folder_state
    ldrb r0, [r4]
    cmp r0, #1
    bne folder_frame_out
    ldr r1, =SCREEN_MANAGER
    ldr r1, [r1]
    ldr r2, [r1, #0x2c]
    cmp r2, #1
    movne r0, #0
    strbne r0, [r4]
    bne folder_frame_out
    ldrb r5, [r4, #1]           ; r5 = first column, r6 = first line of the folder the dial is on
    mov r6, #0
folder_row:
    cmp r5, #3
    subge r5, r5, #3
    addge r6, r6, #21
    bge folder_row
    mov r0, #42
    mul r5, r0, r5
    add r5, r5, #1
    add r6, r6, #1
    ldr r7, =folder_bits
    ldr r8, =DISPLAY_FB
    ldr r3, =MG_VRAM
    mov r2, #0                  ; r2 = byte: its column is r2 & 127, its first line r2 / 128 * 8
folder_byte:
    ldrb r0, [r7, r2]
    and r1, r2, #127
    sub r1, r1, r5
    cmp r1, #41
    bhs folder_store
    mov r12, r2, lsr #7
    mov r12, r12, lsl #3
    sub r12, r12, r6            ; line of bit 0 inside the folder, -7 to 20 where they touch
    cmn r12, #8
    ble folder_store
    cmp r12, #20
    bge folder_store
    mov r1, #255
    cmp r12, #0
    rsblt lr, r12, #0
    movlt r1, r1, lsl lr
    cmp r12, #12                ; the bits below the folder's last line
    subgt lr, r12, #12
    movgt r12, #255
    movgt r12, r12, lsr lr
    andgt r1, r1, r12
    and r1, r1, #255
    eor r0, r0, r1
folder_store:
    strb r0, [r8, r2]
    strb r0, [r3, r2]
    add r2, r2, #1
    cmp r2, #1024
    blo folder_byte
    mov r0, #0
    mov r1, #0
    mov r2, #127
    mov r3, #63
    ldr r12, =MG_MARK
    blx r12
folder_frame_out:
    pop {r4-r8, pc}
.pool

folder_state:
    .word 0                     ; byte 0 open, byte 1 the folder the dial is on, byte 2 SHIFT held
folder_screens:
    .byte 3, 7, 19, 21, 37, 8, 14, 10, 45, 0, 0, 0
