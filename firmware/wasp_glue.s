; korg.file.frame(array, file, value) with a file from 102 on is ours: the way from our pages (firmware/*.js) into the machine code beside them.
; 102, 105, 106: WASP 303 (wasp_303.s). 103, 104: drawing (wasp_menu.s). 107 to 109: WASP KICK (wasp_kick.s). 100, 101: WASP INFO (wasp_guard.s).
w_glue:
    cmp r1, #102
    beq w3_glue
    cmp r1, #101
    beq wg_do
    blo wg_ask
    cmp r1, #108
    bhs k_mod
    cmp r1, #107
    beq k_put
    cmp r1, #106
    beq w3_put
    cmp r1, #105
    beq w3_ask
    b wm_glue
