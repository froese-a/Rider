// Beim Bauen bekommen alle Variablen, Listen und Blöcke englische Namen.
const W = `
Ah p_angle|Ak p_curve|Aloop p_loop|Ax p_x|Ay p_y|Beweglich moving_pieces|Diamanten Diamonds|Drehpause Flip_delay|Drehtempo Flip_speed|Farbe_a Color_A|Farbe_b Color_B
Farbe_gitter Color_grid|Farbe_innen Color_inside|Farbe_tief1 Color_deep1|Farbe_tief2 Color_deep2|Farbe_tief3 Color_deep3|Gx saw_x|Gy saw_y|Jx chaser_x|Jy chaser_y|Level_frei Level_unlocked
Liedlaenge Song_length|Lvl_b0 Level_first_section|Lvl_b1 Level_last_section|Lx line_x|Ly line_y|Motor Motor|Ox spot_x|Oy spot_y|Regenbogen Rainbow|Reihe Section_order|Rw result_angle|Schwerkraft Gravity
Sicht_x0 Zoom_from|Sicht_x1 Zoom_to|Spur_da Trail_owned|Spur_preis Trail_price|Spur_x Trail_x|Spur_y Trail_y|Bike_da Bike_owned|Bike_preis Bike_price|Tempo_max Top_speed|Tx band_x|Ty band_y|Vx piece_vx|Vy piece_vy
Weg_x Path_x|Weg_y Path_y|Wx world_x|Wy world_y|Zx jaw_x|Zy jaw_y|ab from|an_den_start go_to_start|art kind|baue add_section|baue_code make_code|baustein_x section_x|baustein_y section_y|beginne begin_ride|beruehrt touches
beurteile_tempo judge_speed|bewege_kamera move_camera|bewege_teile move_pieces|bewegt_ab moving_from|bike_nr bike_no|bild_nr frame_no|blick look|boden ground|breite width|brich_platten break_plates|da there|dauer duration|deko decorate
dia_fahrt gems_this_ride|dicke thickness|diff difference|dreh spin|dreh_bild picture_angle|drehe_stueck turn_piece|druecke read_input|ende end|fahre_ein_bild ride_one_frame|farbe color|folge_mitte follow_center|frei clear|gedreht turned|gedrueckt pressed|gewaehlt chosen
gr scale|grad degrees|grund reason|gruppe group|haenge_an append_number|hat owned|heben lift|hi high|hoch up|jagd_nr chaser_no|jagd_weg chaser_way|jage chase|kam_x camera_x|kam_y camera_y|kante edge|klon is_clone|lade_code load_code|lade_level load_level|laeuft playing
lage_saege saw_position|lage_zacken jaw_position|lande land|lauf run|lege_fest choose_text|len length|lies read_digits|linie draw_line|lo low|luftzeit air_time|male_spur draw_trail|mass zoom|mischung shuffle_seed|mit_strichen with_dashes|nah near|naht_x seam_x|naht_y seam_y
neigung tilt|neigung_v tilt_speed|neon neon_line|neu_frei newly_unlocked|nr no|nur_ziffern digits_only|ort spot|pfeil draw_arrow|popup popup|popup_zeit popup_time|preis price|pruef check|pruefe_absturz check_crash|pruefe_gefahren check_dangers|pruefe_verbunden check_connected|pruefzahl check_number
punkt track_point|punkt_malen draw_dot|richtung direction_of|saltos flips|sammle collect_diamonds|schale_malen draw_pan|schalte_frei unlock_next|schein glow|schon_stueck same_piece|schonzeit safe_time|schritt_boden step_ground|schritt_luft step_air|setze_auf_bahn put_on_track|springe_ab take_off
spur_nr trail_no|stelle digit|stellen digits|stempel stamp_saw|strich draw_stroke|stueck piece|such_ab search_from|suche_boden find_ground|summe total|teil part|tempo_bei speed_at|tempo_urteil speed_verdict|tief depth|tiefer lower|ton sound|ton_an sound_on|treffer hit|treffer_s hit_at
unten lowest|unter_da below_found|unter_h below_angle|unter_y below_y|urteil verdict|verbunden connected|vorher before|vorn front_width|warte waiting|weit spacing|weiter next|welle wave|wellig wavy|welt to_world|welt_gezeigt world_shown|welt_nr world_no|welt_seite world_page|winkel angle|wo where
zacke draw_tooth|zacke_fest draw_stand|zaehlt counts|zahl number|zeichne draw_everything|zeichne_diamanten draw_diamonds|zeichne_felder draw_zero_g|zeichne_fortschritt draw_progress|zeichne_kulisse draw_scenery|zeichne_saegen draw_saws|zeichne_spur draw_my_trail|zeichne_stacheln draw_spikes|zeichne_stueck draw_piece
zeichne_ziel draw_finish|zeig_bike shown_bike|zeig_spur shown_trail|zeige_spur show_trail|ziel_x finish_x|ziel_y finish_y|ziffern only_digits|zoom_nr zoom_no|zustand state|zustand_kauf buy_state|ok ok|text text|treffer hit`;
const map = new Map(W.trim().split(/[|\n]/).map((p) => p.split(' ')));
// Listen mit Vorsilbe: Bst_ = Section_, Stk_ = Piece_ usw.
const PRE = { Bst: 'Section', Stk: 'Piece', St: 'Live', Pkt: 'Point', Sag: 'Saw', Sg: 'LiveSaw', Zck: 'Spike', Zk: 'LiveSpike', Dia: 'Gem', Dm: 'LiveGem', Feld: 'Zone', Fd: 'LiveZone', Jagd: 'Chaser', Jg: 'LiveChaser' };
const SUF = { bib: 'id', art: 'kind', blick: 'look', bogen: 'thin', brems: 'brake', dick: 'thick', haft: 'magnet', kante: 'edge', lauf: 'run', offen: 'open', schub: 'boost', schuss: 'shot', welle: 'wave', kreis: 'circle', sicht: 'zoom', aus: 'off', bew: 'moving', bruch: 'broken', von: 'from', weg: 'way', zeit: 'time', da: 'there', ang: 'angle', ab: 'from', len: 'length', sprx: 'bounce_x', spry: 'bounce_y' };
export function name(w) {
  if (map.has(w)) return map.get(w);
  const m = /^([A-Z][a-z]+)_(\w+)$/.exec(w);
  if (m && PRE[m[1]]) return PRE[m[1]] + '_' + (SUF[m[2]] || m[2]);
  return w;
}
// Ersetzt Namen im Quelltext, lässt Texte in Anführungszeichen stehen und Kommentare unberührt (bis auf genannte Listen).
export const englisch = (src) => src.replace(/\/\/.*$|"[^"\n]*"|[A-Za-z_]\w*/gm, (w) => (w[0] === '"' ? w : w.startsWith('//') ? w.replace(/"Bst_..."/g, "Section_...").replace(/\b[ADGJLRTVWZ][akhwxy]\b/g, name) : name(w)));
