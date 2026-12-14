from pathlib import Path
from PIL import Image
import math

ROOT = Path(r"c:\Users\Noctus\Documents\Tessera_legacy")
SRC_ROOT = ROOT / "new caracters"
DST_ROOT = ROOT / "public" / "characters"

# Exact curated cell indices on each 4x3 (cells 0..11) HD sheet:
# - run_cells (4 frames): strictly pure running strides with consistent weapon/pose
# - atk_cells (5 frames): windup -> lunge -> impact slash -> follow-through (no static idle stalls)
CHARACTER_SPECS = [
    ("01_druid_nature_stag_horn_green", "druid_stag_green", [4, 5, 6, 5], [7, 8, 9, 9, 10]),
    ("02_druid_nature_stag_horn_autumn", "druid_stag_autumn", [4, 5, 6, 5], [7, 8, 9, 9, 10]),
    ("03_druid_blossom_grove_green", "druid_blossom_green", [4, 5, 6, 5], [7, 8, 9, 9, 10]),
    ("04_druid_blossom_grove_sakura", "druid_blossom_sakura", [4, 5, 6, 5], [7, 8, 9, 9, 10]),
    ("05_druid_wildshape_wolf_white", "druid_wolf_white", [4, 5, 6, 5], [7, 8, 9, 9, 10]),
    ("06_druid_wildshape_wolf_dark", "druid_wolf_dark", [4, 5, 6, 5], [7, 8, 9, 9, 10]),
    ("07_shaman_fox_mask_white", "shaman_fox_white", [5, 6, 5, 6], [10, 9, 9, 10, 8]),
    ("08_shaman_fox_mask_black", "shaman_fox_black", [5, 6, 5, 6], [10, 9, 9, 10, 8]),
    ("09_shaman_totem_drum_01", "shaman_totem_dawn", [4, 5, 6, 5], [7, 7, 9, 10, 10]),
    ("10_shaman_totem_drum_02", "shaman_totem_dusk", [4, 5, 6, 5], [7, 7, 9, 10, 10]),
    ("11_shaman_spirit_medium_01", "shaman_spirit_celestial", [5, 6, 5, 6], [8, 8, 9, 10, 10]),
    ("12_shaman_spirit_medium_02", "shaman_spirit_crimson", [5, 6, 5, 6], [8, 8, 9, 10, 10]),
    ("13_evoker_dragon_crest_crimson", "evoker_dragon_crimson", [4, 5, 4, 5], [7, 8, 9, 10, 10]),
    ("14_evoker_dragon_crest_obsidian", "evoker_dragon_obsidian", [4, 5, 4, 5], [7, 8, 9, 10, 10]),
    ("15_evoker_phoenix_caller", "evoker_phoenix_caller", [5, 6, 5, 6], [8, 9, 9, 10, 8]),
    ("16_evoker_eidolon_pact_binder", "evoker_eidolon_binder", [4, 5, 4, 5], [7, 8, 9, 10, 10]),
]

CANVAS_W = 118
CANVAS_H = 116
BOT_MARGIN = 11
HD_TO_GAME_SCALE = 0.275  # From 320x320 HD cell -> ~68-74px tall sprite matching native heroes


def clean_chroma_edge(img: Image.Image) -> Image.Image:
    w, h = img.size
    out = img.copy()
    ap = out.load()
    to_clear = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = ap[x, y]
            if a == 0:
                continue
            if g > r + 32 and g > b + 32 and r < 55 and b < 55:
                touches_empty = (
                    x == 0 or y == 0 or x == w - 1 or y == h - 1
                    or ap[x - 1, y][3] < 40
                    or ap[x + 1, y][3] < 40
                    or ap[x, y - 1][3] < 40
                    or ap[x, y + 1][3] < 40
                )
                if touches_empty:
                    to_clear.append((x, y))
    for x, y in to_clear:
        ap[x, y] = (0, 0, 0, 0)
    return out


def crop_hd_cells(sheet_path: Path) -> list[Image.Image]:
    sheet = Image.open(sheet_path).convert("RGBA")
    cw, ch = sheet.width // 4, sheet.height // 3
    cells = []
    for r in range(3):
        for c in range(4):
            cell = sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
            cells.append(clean_chroma_edge(cell))
    return cells


def find_head_dx(ref_img: Image.Image, cur_img: Image.Image) -> int:
    """Finds horizontal offset dx that locks cur_img's head silhouette onto ref_img's head."""
    rw, rh = ref_img.size
    rb = ref_img.getbbox()
    cb = cur_img.getbbox()
    if not rb or not cb:
        return 0

    # Extract head/upper-face binary/luma profile (rows 15%..45% of ref height)
    ry0 = rb[1] + int((rb[3] - rb[1]) * 0.14)
    ry1 = rb[1] + int((rb[3] - rb[1]) * 0.44)
    # Trim horizontal ends (ignore staff/horns far outside core torso width)
    rcx = (rb[0] + rb[2]) // 2
    rx0 = max(0, rcx - 38)
    rx1 = min(rw, rcx + 38)

    rp = ref_img.load()
    cp = cur_img.load()
    # Allow vertical shift matching height difference between standing and crouching/running poses
    cy0_base = cb[1] + int((cb[3] - cb[1]) * 0.14)
    dy_est = cy0_base - ry0

    best_score = -1e18
    best_dx = 0
    for dx in range(-40, 41, 2):
        score = 0.0
        for y in range(ry0, ry1, 2):
            cy = y + dy_est
            if cy < 0 or cy >= rh:
                continue
            for x in range(rx0, rx1, 2):
                cx = x + dx
                ra = rp[x, y][3]
                if 0 <= cx < rw:
                    ca = cp[cx, cy][3]
                    if ra > 128 and ca > 128:
                        # Color closeness + overlap reward
                        diff = abs(rp[x, y][0] - cp[cx, cy][0]) + abs(rp[x, y][1] - cp[cx, cy][1]) + abs(rp[x, y][2] - cp[cx, cy][2])
                        score += max(0.0, 220.0 - diff)
                    elif (ra > 128) != (ca > 128):
                        score -= 90.0
        if score > best_score:
            best_score = score
            best_dx = dx

    # Refine +/-2px at 1px step
    best_dx_fine = best_dx
    for dx in range(best_dx - 2, best_dx + 3):
        score = 0.0
        for y in range(ry0, ry1, 2):
            cy = y + dy_est
            if cy < 0 or cy >= rh:
                continue
            for x in range(rx0, rx1, 2):
                cx = x + dx
                ra = rp[x, y][3]
                if 0 <= cx < rw:
                    ca = cp[cx, cy][3]
                    if ra > 128 and ca > 128:
                        diff = abs(rp[x, y][0] - cp[cx, cy][0]) + abs(rp[x, y][1] - cp[cx, cy][1]) + abs(rp[x, y][2] - cp[cx, cy][2])
                        score += max(0.0, 220.0 - diff)
                    elif (ra > 128) != (ca > 128):
                        score -= 90.0
        if score > best_score:
            best_score = score
            best_dx_fine = dx

    # cur_img pixel at x + dx aligns to ref pixel at x -> shift cur_img by -best_dx_fine
    return -best_dx_fine


def render_aligned_hd(cell_img: Image.Image, dx_hd: int, baseline_bottom_hd: int, ref_center_hd: int) -> Image.Image:
    bb = cell_img.getbbox()
    if not bb:
        return Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))

    # Scale smoothly with LANCZOS directly from 320x320 HD cell
    cw, ch = bb[2] - bb[0], bb[3] - bb[1]
    scale = HD_TO_GAME_SCALE

    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    # Clamp gently only if wide slash effect exceeds canvas edges when head-anchored
    crop = cell_img.crop(bb)
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)

    # Map head anchor (ref_center_hd in HD coords) to center of game canvas (CANVAS_W / 2)
    # In cell_img coords, bb[0] sits at offset (bb[0] + dx_hd - ref_center_hd) from anchor
    rel_x = (bb[0] + dx_hd - ref_center_hd) * scale
    paste_x = int(round(CANVAS_W / 2.0 + rel_x))
    paste_x = max(1, min(CANVAS_W - nw - 1, paste_x))

    # Ground feet cleanly at CANVAS_H - BOT_MARGIN (preserving genuine upward lift)
    src_lift = max(0, baseline_bottom_hd - bb[3])
    dst_lift = int(round(src_lift * scale))
    paste_y = max(1, min(CANVAS_H - nh, CANVAS_H - BOT_MARGIN - dst_lift - nh))

    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    canvas.paste(resized, (paste_x, paste_y), resized)
    return canvas


def main():
    for src_name, dst_name, run_cells, atk_cells in CHARACTER_SPECS:
        hd_path = SRC_ROOT / src_name / f"{src_name}_sheet_4x3_HD_1280x960.png"
        dst_dir = DST_ROOT / dst_name
        dst_dir.mkdir(parents=True, exist_ok=True)

        cells = crop_hd_cells(hd_path)
        ref = cells[0]
        rb = ref.getbbox()
        baseline_bottom_hd = rb[3] if rb else 300
        # Anchor horizontally on reference core head/body X center
        ref_center_hd = (rb[0] + rb[2]) // 2 if rb else 160

        # Idle 0..3
        for k in range(4):
            dx = 0 if k == 0 else find_head_dx(ref, cells[k])
            out = render_aligned_hd(cells[k], dx, baseline_bottom_hd, ref_center_hd)
            out.save(dst_dir / f"idle_{k}.png", "PNG")

        # Run 0..3
        for k, cidx in enumerate(run_cells):
            dx = find_head_dx(ref, cells[cidx])
            out = render_aligned_hd(cells[cidx], dx, baseline_bottom_hd, ref_center_hd)
            out.save(dst_dir / f"run_{k}.png", "PNG")

        # Attack 0..4
        for k, cidx in enumerate(atk_cells):
            dx = find_head_dx(ref, cells[cidx])
            out = render_aligned_hd(cells[cidx], dx, baseline_bottom_hd, ref_center_hd)
            out.save(dst_dir / f"attack_{k}.png", "PNG")

        print(f"Enhanced {dst_name} from HD sheet (run={run_cells}, atk={atk_cells})")


if __name__ == "__main__":
    main()
