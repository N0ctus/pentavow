from pathlib import Path
from PIL import Image

ROOT = Path(r"c:\Users\Noctus\Documents\Tessera_legacy")
SRC_ROOT = ROOT / "new caracters"
DST_ROOT = ROOT / "public" / "characters"

# Map source folder -> destination public/characters/<folderName>
CHARACTER_MAP = [
    ("01_druid_nature_stag_horn_green", "druid_stag_green"),
    ("02_druid_nature_stag_horn_autumn", "druid_stag_autumn"),
    ("03_druid_blossom_grove_green", "druid_blossom_green"),
    ("04_druid_blossom_grove_sakura", "druid_blossom_sakura"),
    ("05_druid_wildshape_wolf_white", "druid_wolf_white"),
    ("06_druid_wildshape_wolf_dark", "druid_wolf_dark"),
    ("07_shaman_fox_mask_white", "shaman_fox_white"),
    ("08_shaman_fox_mask_black", "shaman_fox_black"),
    ("09_shaman_totem_drum_01", "shaman_totem_dawn"),
    ("10_shaman_totem_drum_02", "shaman_totem_dusk"),
    ("11_shaman_spirit_medium_01", "shaman_spirit_celestial"),
    ("12_shaman_spirit_medium_02", "shaman_spirit_crimson"),
    ("13_evoker_dragon_crest_crimson", "evoker_dragon_crimson"),
    ("14_evoker_dragon_crest_obsidian", "evoker_dragon_obsidian"),
    ("15_evoker_phoenix_caller", "evoker_phoenix_caller"),
    ("16_evoker_eidolon_pact_binder", "evoker_eidolon_binder"),
]

CANVAS_W = 118
CANVAS_H = 116
BOT_MARGIN = 11
TARGET_SCALE = 0.56  # Matches ~65-75px native Senran hero proportions inside 118x116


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
            # Clear exterior neon-green chroma bleed pixels adjacent to transparent background
            if g > r + 35 and g > b + 35 and r < 45 and b < 45:
                touches_empty = (
                    x == 0 or y == 0 or x == w - 1 or y == h - 1
                    or ap[x - 1, y][3] == 0
                    or ap[x + 1, y][3] == 0
                    or ap[x, y - 1][3] == 0
                    or ap[x, y + 1][3] == 0
                )
                if touches_empty:
                    to_clear.append((x, y))
    for x, y in to_clear:
        ap[x, y] = (0, 0, 0, 0)
    return out


def x_median(img: Image.Image) -> int:
    w, h = img.size
    ap = img.load()
    xs = [x for y in range(h) for x in range(w) if ap[x, y][3] > 20]
    if not xs:
        return w // 2
    xs.sort()
    return xs[len(xs) // 2]


def normalize_frame(img: Image.Image, target_bottom_y: int) -> Image.Image:
    cleaned = clean_chroma_edge(img)
    bb = cleaned.getbbox()
    if not bb:
        return Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))

    crop = cleaned.crop(bb)
    cw, ch = crop.size
    nw = max(1, int(round(cw * TARGET_SCALE)))
    nh = max(1, int(round(ch * TARGET_SCALE)))

    # Clamp gently only if an attack aura exceeds canvas limits
    max_w = CANVAS_W - 4
    max_h = CANVAS_H - 4
    if nw > max_w or nh > max_h:
        s = min(max_w / cw, max_h / ch)
        nw = max(1, int(round(cw * s)))
        nh = max(1, int(round(ch * s)))

    resized = crop.resize((nw, nh), Image.NEAREST)
    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))

    # Ground proportionally preserving any jump offset relative to idle baseline
    src_lift = max(0, target_bottom_y - bb[3])
    dst_lift = int(round(src_lift * TARGET_SCALE))
    paste_x = max(2, min(CANVAS_W - nw - 2, (CANVAS_W - nw) // 2))
    paste_y = max(2, min(CANVAS_H - nh, CANVAS_H - BOT_MARGIN - dst_lift - nh))
    canvas.paste(resized, (paste_x, paste_y), resized)
    return canvas


def align_horizontally(frames: list[Image.Image], anchor_x: int) -> list[Image.Image]:
    out = []
    for im in frames:
        bb = im.getbbox()
        if not bb:
            out.append(im)
            continue
        med = x_median(im)
        dx = anchor_x - med
        lo = 2 - bb[0]
        hi = (CANVAS_W - 3) - bb[2]
        if lo <= hi:
            dx = max(lo, min(hi, dx))
        else:
            dx = 0
        if dx == 0:
            out.append(im)
            continue
        shifted = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
        shifted.paste(im.crop((max(0, -dx), 0, min(CANVAS_W, CANVAS_W - dx), CANVAS_H)), (max(0, dx), 0))
        out.append(shifted)
    return out


def main():
    imported = 0
    for src_name, dst_name in CHARACTER_MAP:
        src_frames = SRC_ROOT / src_name / "frames"
        dst_dir = DST_ROOT / dst_name
        if not src_frames.exists():
            raise FileNotFoundError(f"Missing frames dir: {src_frames}")
        dst_dir.mkdir(parents=True, exist_ok=True)

        # Baseline grounded bottom Y from idle_0
        i0_raw = clean_chroma_edge(Image.open(src_frames / "idle_0.png").convert("RGBA"))
        i0_bb = i0_raw.getbbox()
        baseline_bottom = i0_bb[3] if i0_bb else 150

        idle_imgs = [
            normalize_frame(Image.open(src_frames / f"idle_{k}.png").convert("RGBA"), baseline_bottom)
            for k in range(4)
        ]
        anchor_x = x_median(idle_imgs[0])
        idle_imgs = align_horizontally(idle_imgs, anchor_x)
        for k, im in enumerate(idle_imgs):
            im.save(dst_dir / f"idle_{k}.png", "PNG")

        # Build 4-frame smooth stride: run_0, run_1, run_2, run_3 (= run_1 ping-pong)
        run_src_indices = [0, 1, 2, 1]
        run_imgs = [
            normalize_frame(Image.open(src_frames / f"run_{rk}.png").convert("RGBA"), baseline_bottom)
            for rk in run_src_indices
        ]
        run_imgs = align_horizontally(run_imgs, anchor_x)
        for k, im in enumerate(run_imgs):
            im.save(dst_dir / f"run_{k}.png", "PNG")

        atk_imgs = [
            normalize_frame(Image.open(src_frames / f"attack_{k}.png").convert("RGBA"), baseline_bottom)
            for k in range(5)
        ]
        atk_imgs = align_horizontally(atk_imgs, anchor_x)
        for k, im in enumerate(atk_imgs):
            im.save(dst_dir / f"attack_{k}.png", "PNG")

        imported += 1
        print(f"Imported {dst_name} (13 frames) from {src_name}")

    print(f"Successfully imported {imported} characters ({imported * 13} frames).")


if __name__ == "__main__":
    main()
