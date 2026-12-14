import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

ROOT = Path(r"c:\Users\Noctus\Documents\Tessera_legacy")
SWORDS_DIR = ROOT / "public" / "swords"
OUT_TS = ROOT / "src" / "data" / "chromaWeapons.ts"
PREVIEW_DIR = Path(
    r"C:\Users\Noctus\.gemini\antigravity\brain\ed8f7e2a-2a4d-4d17-a916-4f80d28f7a70\scratch\chroma_weapons_preview"
)

ELEMENT_TARGETS = {
    "LIGHT": (44.0, 1.04, 1.12),   # Solar Gold / Sacred Ivory
    "WATER": (200.0, 1.05, 1.05),  # Crystalline Azure / Frost
    "WIND":  (146.0, 0.98, 1.04),  # Jade Tempest / Verdant Gale
    "DARK":  (280.0, 1.06, 0.98),  # Abyssal Violet / Obsidian
    "FIRE":  (8.0, 1.08, 1.05),    # Vermilion / Flame
}

CATEGORY_QUOTAS = [
    ("SHIELD", 56),
    ("STAFF", 41),
    ("MACE", 39),
    ("BOW", 38),
    ("TOME", 38),
    ("DAGGERS", 33),
    ("RELIC", 24),
    ("GREATBLADE", 11),
]

# Rarity weights balanced across 1★..5★ (280 total)
RARITY_CYCLE = [
    1, 1, 2, 2, 3, 3, 3, 4, 4, 5,
    1, 2, 2, 3, 3, 4, 4, 5, 3, 4,
]

# Weighted element cycle so every category evenly spans LIGHT, WATER, WIND, DARK
ELEMENT_CYCLE = [
    "LIGHT", "WATER", "WIND", "DARK", "LIGHT",
    "WATER", "WIND", "LIGHT", "DARK", "WATER",
    "WIND", "LIGHT", "WATER", "WIND", "DARK",
    "LIGHT", "WATER", "WIND", "LIGHT", "DARK",
]

SHIELD_BASES = [
    "sword_2.png", "sword_49.png", "sword_59.png", "sword_43.png",
    "sword_52.png", "sword_25.png", "sword_80.png", "sword_77.png",
    "sword_15.png", "sword_19.png", "sword_21.png", "sword_35.png",
    "sword_63.png", "sword_74.png", "sword_24.png", "sword_33.png",
]

PREFIX_BY_ELEM = {
    "LIGHT": ["Solaris", "Aurelian", "Seraphic", "Dawnbreaker", "Astral", "Radiant", "Valkyrie", "Sunforged", "Hallowed", "Celestial", "Luminous", "Elysian"],
    "WATER": ["Glacial", "Abyssal", "Leviathan", "Tidal", "Cryo", "Monsoon", "Cerulean", "Hydra", "Rimefrost", "Siren", "Mistweaver", "Aqua"],
    "WIND":  ["Tempest", "Zephyr", "Jade", "Cyclone", "Gale", "Emerald", "Sylvan", "Vortex", "Verdant", "Tornado", "Skyward", "Kamaitachi"],
    "DARK":  ["Umbral", "Void", "Eclipse", "Shadow", "Obsidian", "Nightfall", "Phantom", "Hexbound", "Dread", "Nocturne", "Nether", "Cursed"],
    "FIRE":  ["Infernal", "Crimson", "Pyre", "Volcanic", "Ember", "Solar", "Scorching", "Ignis"],
}

NOUN_BY_CAT = {
    "SHIELD":     ["Aegis", "Bulwark", "Bastion", "Pavise", "Ward", "Tower Shield", "Escutcheon", "Rampart"],
    "STAFF":      ["Scepter", "Crook", "Stave", "Caduceus", "Wand", "Rod", "Crozier", "Conduit"],
    "MACE":       ["Maul", "Warhammer", "Morningstar", "Flail", "Cudgel", "Gavel", "Crusher", "Greathammer"],
    "BOW":        ["Longbow", "Recurve", "Skybow", "Greatbow", "Crossbow", "Arbalest", "Windbow", "Warbow"],
    "TOME":       ["Grimoire", "Codex", "Scripture", "Compendium", "Lexicon", "Chronicle", "Tome", "Scrolls"],
    "DAGGERS":    ["Kunai", "Stilettos", "Twin-Fangs", "Kris", "Talons", "Dirks", "Wakizashi", "Shanks"],
    "RELIC":      ["Censer", "Talisman", "Kagura Bell", "Seal", "Pendulum", "Astrolabe", "Ofuda", "Reliquary"],
    "GREATBLADE": ["Nodachi", "Odachi", "Claymore", "Greatsword", "Zweihander", "Broadblade", "Excalibur", "Tachi"],
}


def collect_category_bases():
    cat_icons = defaultdict(list)
    for fn in ["src/data/weapons.ts", "src/data/legendarySwords.ts", "src/data/summonNightWeapons.ts"]:
        txt = (ROOT / fn).read_text(encoding="utf-8")
        for b in re.findall(r"\{[^{}]+\}", txt, re.S):
            m_cat = re.search(r'["\']?category["\']?\s*:\s*["\']([^"\']+)["\']', b)
            m_ic = re.search(r'["\']?icon["\']?\s*:\s*["\']\./swords/([^"\']+)["\']', b)
            if m_cat and m_ic:
                ic = m_ic.group(1)
                if ic not in cat_icons[m_cat.group(1)]:
                    cat_icons[m_cat.group(1)].append(ic)

    # Prefer icons with rich colored pixels (>= 20 saturated pixels) for vibrant chroma swaps
    filtered = {}
    for cat, icons in cat_icons.items():
        rich = []
        for ic in icons:
            p = SWORDS_DIR / ic
            if not p.exists():
                continue
            arr = np.array(Image.open(p).convert("RGBA"))
            rgb = arr[..., :3].astype(np.float32) / 255.0
            a = arr[..., 3] > 20
            mx, mn = rgb.max(axis=-1), rgb.min(axis=-1)
            sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0.0)
            rich_cnt = int((a & (sat >= 0.22) & (mx >= 0.25)).sum())
            rich.append((rich_cnt, ic))
        rich.sort(reverse=True)
        filtered[cat] = [ic for cnt, ic in rich if cnt >= 12] or [ic for _, ic in rich]
    return filtered


def recolor_weapon(arr: np.ndarray, element: str) -> np.ndarray:
    out = arr.copy()
    th, sm, vm = ELEMENT_TARGETS[element]
    rgb = arr[..., :3].astype(np.float32) / 255.0
    a = arr[..., 3]
    mx = rgb.max(axis=-1)
    mn = rgb.min(axis=-1)
    df = mx - mn
    vv = mx
    ss = np.where(mx > 0, df / np.maximum(mx, 1e-6), 0.0)

    # Keep dark outlines (vv < 0.19) & silver/neutral steel highlights (ss < 0.16)
    mask = (a >= 12) & (vv >= 0.19) & (ss >= 0.16)
    if not mask.any():
        # Monochrome iron base: gently tint bright metallic bevels (vv >= 0.48) toward element sheen
        mask = (a >= 12) & (vv >= 0.48)
        if not mask.any():
            return out
        ss = np.where(mask, np.maximum(ss, 0.55), ss)

    nh = (th % 360.0) / 60.0
    ns = np.clip(ss[mask] * sm, 0.0, 1.0)
    nv = np.clip(vv[mask] * vm, 0.0, 1.0)
    c = nv * ns
    x_val = c * (1.0 - abs((nh % 2.0) - 1.0))
    m0 = nv - c
    sec = int(nh) % 6
    if sec == 0: rr, gg, bb = c, x_val, np.zeros_like(c)
    elif sec == 1: rr, gg, bb = x_val, c, np.zeros_like(c)
    elif sec == 2: rr, gg, bb = np.zeros_like(c), c, x_val
    elif sec == 3: rr, gg, bb = np.zeros_like(c), x_val, c
    elif sec == 4: rr, gg, bb = x_val, np.zeros_like(c), c
    else: rr, gg, bb = c, np.zeros_like(c), x_val

    out[mask, 0] = np.clip(np.round((rr + m0) * 255.0), 0, 255).astype(np.uint8)
    out[mask, 1] = np.clip(np.round((gg + m0) * 255.0), 0, 255).astype(np.uint8)
    out[mask, 2] = np.clip(np.round((bb + m0) * 255.0), 0, 255).astype(np.uint8)
    return out


def make_weapon_stats(cat: str, elem: str, rarity: int, idx: int):
    # Scale cleanly with CORE_WEAPONS & SUMMON_NIGHT_WEAPONS balance curves
    atk_by_r = {1: 60, 2: 96, 3: 142, 4: 196, 5: 258}
    base_power = atk_by_r[rarity] + ((idx % 5) * 6)
    is_magic = cat in ("STAFF", "TOME", "RELIC")
    is_tank = cat == "SHIELD"
    is_heal = (elem == "LIGHT" and cat in ("STAFF", "RELIC", "MACE") and idx % 3 == 0)

    if is_tank:
        base_atk = int(round(base_power * 0.45))
        base_matk = int(round(base_power * 0.25))
        effect_type = "BUFF_DEF"
        cd = 7 if rarity >= 4 else 6
        ether = 35 if rarity >= 4 else 25
        act_mult = round(0.24 + rarity * 0.04, 2)
        ult_mult = round(0.45 + rarity * 0.08, 2)
        hits, ult_hits = 1, 1
        act_name = f"{elem.title()} Bastion"
        ult_name = f"{elem.title()} Sanctuary Aegis"
    elif is_heal:
        base_atk = int(round(base_power * 0.28))
        base_matk = int(round(base_power * 0.96))
        effect_type = "HEAL"
        cd = 7 if rarity >= 4 else 6
        ether = 35 if rarity >= 4 else 25
        act_mult = round(0.20 + rarity * 0.04, 2)
        ult_mult = round(0.45 + rarity * 0.07, 2)
        hits, ult_hits = 1, 1
        act_name = f"{elem.title()} Benediction"
        ult_name = "Celestial Renewal Hymn"
    else:
        effect_type = "DAMAGE"
        if is_magic:
            base_atk = int(round(base_power * 0.30))
            base_matk = base_power
        else:
            base_atk = base_power
            base_matk = int(round(base_power * 0.28))
        cd = 5 if cat in ("DAGGERS", "BOW") else 6 if rarity <= 3 else 7
        ether = 20 + rarity * 3
        act_mult = round(1.15 + rarity * 0.32, 2)
        ult_mult = round(2.4 + rarity * 1.12, 2)
        hits = 2 if cat in ("DAGGERS", "BOW") else (2 if rarity >= 5 else 1)
        ult_hits = min(7, 2 + rarity + (1 if cat in ("DAGGERS", "BOW") else 0))
        act_name = f"{elem.title()} {cat.title()} Strike"
        ult_name = f"{elem.title()} Astral Cataclysm"

    obj = {
        "id": f"w-chr-{idx:03d}",
        "icon": f"./swords/cw_{idx:03d}.png",
        "name": "",  # populated below
        "rarity": rarity,
        "element": elem,
        "category": cat,
        "baseAtk": base_atk,
        "baseMatk": base_matk,
        "cooldownSec": cd,
        "etherGain": ether,
        "activeSkillName": act_name,
        "activeMultiplier": act_mult,
        "ultimateSkillName": ult_name,
        "ultimateMultiplier": ult_mult,
        "effectType": effect_type,
        "hits": hits,
        "ultHits": ult_hits,
        "description": f"Elemental chroma {cat.lower()} tempered with {elem.lower()} ether crystals for Kamigawa's cross-realm vanguard.",
    }
    if cat in ("DAGGERS", "BOW") and effect_type == "DAMAGE":
        obj["critBonus"] = round(0.12 + rarity * 0.05, 2)
    return obj


def main():
    cat_bases = collect_category_bases()
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    weapons = []
    used_names = set()
    idx = 1

    global_cursor = 0
    for cat_idx, (cat, quota) in enumerate(CATEGORY_QUOTAS):
        bases = SHIELD_BASES if cat == "SHIELD" else cat_bases[cat]
        for k in range(quota):
            elem = ELEMENT_CYCLE[(k + cat_idx * 3) % len(ELEMENT_CYCLE)]
            if cat == "GREATBLADE":
                # Keep GREATBLADE balanced toward LIGHT / WATER / WIND only (FIRE already 130+)
                elem = ["LIGHT", "WATER", "WIND"][k % 3]
            rarity = RARITY_CYCLE[(k + cat_idx * 2) % len(RARITY_CYCLE)]
            if cat == "GREATBLADE":
                rarity = [3, 4, 5][k % 3]

            base_icon = bases[k % len(bases)]
            prefixes = PREFIX_BY_ELEM[elem]
            nouns = NOUN_BY_CAT[cat]
            pref = prefixes[(k + global_cursor) % len(prefixes)]
            noun = nouns[(k // len(prefixes) + k) % len(nouns)]
            cand_name = f"{pref} {noun}"
            suffix_i = 2
            while cand_name in used_names:
                pref2 = prefixes[(k + global_cursor + suffix_i) % len(prefixes)]
                cand_name = f"{pref2} {noun} {suffix_i}" if f"{pref2} {noun}" in used_names else f"{pref2} {noun}"
                suffix_i += 1
            used_names.add(cand_name)

            src_arr = np.array(Image.open(SWORDS_DIR / base_icon).convert("RGBA"))
            out_arr = recolor_weapon(src_arr, elem)
            Image.fromarray(out_arr, "RGBA").save(SWORDS_DIR / f"cw_{idx:03d}.png")

            w_obj = make_weapon_stats(cat, elem, rarity, idx)
            w_obj["name"] = cand_name
            weapons.append(w_obj)
            idx += 1
            global_cursor += 1

    ts_code = (
        "import { Weapon } from '../types/game';\n\n"
        "// Balanced Elemental Chroma Weapons across all 8 weapon categories & 5 elements (cw_001.png .. cw_280.png)\n"
        f"export const CHROMA_WEAPONS: Weapon[] = {json.dumps(weapons, indent=2)};\n"
    )
    OUT_TS.write_text(ts_code, encoding="utf-8")

    # Summary stats
    print(f"Generated {len(weapons)} chroma weapons -> {OUT_TS}")
    print("  by category:", dict(Counter(w["category"] for w in weapons)))
    print("  by element:", dict(Counter(w["element"] for w in weapons)))
    print("  by rarity:", dict(Counter(w["rarity"] for w in weapons)))

    # Render compact preview sheets (7 rows x 10 cols = 70 icons per page -> 4 pages covering all 280!)
    cols, rows_pg = 10, 7
    cw, ch = 92, 86
    for pg in range(4):
        chunk = weapons[pg * 70 : (pg + 1) * 70]
        sheet = Image.new("RGBA", (cols * cw, rows_pg * ch), (15, 23, 42, 255))
        draw = ImageDraw.Draw(sheet)
        for i, w in enumerate(chunk):
            r, c = divmod(i, cols)
            im = Image.open(SWORDS_DIR / f"cw_{pg*70 + i + 1:03d}.png").convert("RGBA").resize((52, 52), Image.Resampling.NEAREST)
            sheet.paste(im, (c * cw + 20, r * ch + 4), im)
            draw.text((c * cw + 4, r * ch + 58), f"{w['category'][:4]}|{w['element'][:2]}|{w['rarity']}*", fill=(226, 232, 240, 255))
            draw.text((c * cw + 4, r * ch + 70), w["name"][:13], fill=(148, 163, 184, 255))
            draw.rectangle([c * cw, r * ch, (c + 1) * cw - 1, (r + 1) * ch - 1], outline=(30, 41, 59, 255), width=1)
        out_p = PREVIEW_DIR / f"weapons_page_{pg + 1}.png"
        sheet.save(out_p)
        print("Saved preview:", out_p)


if __name__ == "__main__":
    main()
