import os
import colorsys
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

ROOT = Path(r"c:\Users\Noctus\Documents\Tessera_legacy")
CHARS_DIR = ROOT / "public" / "characters"
PREVIEW_DIR = Path(
    r"C:\Users\Noctus\.gemini\antigravity\brain\ed8f7e2a-2a4d-4d17-a916-4f80d28f7a70\scratch\balanced_skins_preview"
)

# 1. Right-edge adjacent-cell bleeds detected in older extracted bases
BASE_RIGHT_CUTS = {
    "warrior_saito": {"attack_2.png": 115, "attack_4.png": 106},
    "hunter_hawkeye": {"attack_2.png": 112},
    "hunter_greenwind": {"attack_1.png": 112, "attack_2.png": 108, "attack_4.png": 112},
    "monk_toudou": {"attack_2.png": 114, "attack_4.png": 105},
}

BASE_LEFT_CUTS = {
    "demon_hunter_default": {"attack_3.png": 20},
}

# Preserve anime skin tones & dark pixel outlines
def is_skin_pixel(r: int, g: int, b: int, h_deg: float, s: float, v: float) -> bool:
    return (r > g >= b) and (10 <= h_deg <= 42) and (0.12 <= s <= 0.60) and (v >= 0.55) and ((r - b) <= 95)


def remap_frame(arr: np.ndarray, rules) -> np.ndarray:
    out = arr.copy()
    rgb = arr[..., :3].astype(np.float32) / 255.0
    a = arr[..., 3]
    r_i, g_i, b_i = arr[..., 0].astype(np.int32), arr[..., 1].astype(np.int32), arr[..., 2].astype(np.int32)

    mx = rgb.max(axis=-1)
    mn = rgb.min(axis=-1)
    df = mx - mn
    vv = mx
    ss = np.where(mx > 0, df / np.maximum(mx, 1e-6), 0.0)

    hh = np.zeros_like(mx)
    nz = df > 1e-6
    r_f, g_f, b_f = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    m_r = nz & (mx == r_f)
    m_g = nz & (mx == g_f) & (~m_r)
    m_b = nz & (~m_r) & (~m_g)
    hh[m_r] = ((g_f[m_r] - b_f[m_r]) / df[m_r]) % 6.0
    hh[m_g] = ((b_f[m_g] - r_f[m_g]) / df[m_g]) + 2.0
    hh[m_b] = ((r_f[m_b] - g_f[m_b]) / df[m_b]) + 4.0
    h_deg = (hh * 60.0) % 360.0

    skin_mask = (r_i > g_i) & (g_i >= b_i) & (h_deg >= 10.0) & (h_deg <= 42.0) & (ss >= 0.12) & (ss <= 0.60) & (vv >= 0.55) & ((r_i - b_i) <= 95)
    base_ok = (a >= 10) & (vv >= 0.19)
    applied = np.zeros(arr.shape[:2], dtype=bool)

    for h_lo, h_hi, min_s, min_v, protect_skin, th, sm, vm in rules:
        in_hue = (h_deg >= h_lo) & (h_deg <= h_hi) if h_lo <= h_hi else ((h_deg >= h_lo) | (h_deg <= h_hi))
        m = base_ok & (~applied) & in_hue & (ss >= min_s) & (vv >= min_v)
        if protect_skin:
            m = m & (~skin_mask)
        if not m.any():
            continue
        applied |= m
        nh = (th % 360.0) / 60.0
        ns = np.clip(ss[m] * sm, 0.0, 1.0)
        nv = np.clip(vv[m] * vm, 0.0, 1.0)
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
        out[m, 0] = np.clip(np.round((rr + m0) * 255.0), 0, 255).astype(np.uint8)
        out[m, 1] = np.clip(np.round((gg + m0) * 255.0), 0, 255).astype(np.uint8)
        out[m, 2] = np.clip(np.round((bb + m0) * 255.0), 0, 255).astype(np.uint8)
    return out


# 2. Balanced +59 chroma skins -> brings EVERY SINGLE CLASS (all 17) to 8 skins (136 total)
CHROMA_SPECS = [
    # WARRIOR (+2 -> 8)
    ("skin_warrior_hijikata_crimson", "Crimson Shinsengumi Hijikata", "WARRIOR", "warrior_hijikata_crimson", 5,
     "Scarlet Demon Vice-Commander", "Swaps indigo Shinsengumi haori for blazing crimson spirit aura.", "warrior_hijikata",
     [(245, 320, 0.22, 0.22, True, 354, 1.06, 1.02)]),
    ("skin_warrior_saito_gold", "Golden Wolf Saito", "WARRIOR", "warrior_saito_gold", 4,
     "Gilded Fang Swordsman", "Imperial gold sword arcs slicing like sunrise lightning.", "warrior_saito",
     [(165, 240, 0.20, 0.22, True, 44, 1.02, 1.06)]),

    # GUARDIAN (+4 -> 8)
    ("skin_guardian_tadakatsu_cobalt", "Tempest Cobalt Tadakatsu", "GUARDIAN", "guardian_tadakatsu_cobalt", 5,
     "Azure Storm Spear", "Wields roaring cobalt gale-lightning around sapphire greatplate.", "guardian_tadakatsu",
     [(75, 160, 0.22, 0.22, True, 212, 1.05, 1.0), (335, 52, 0.30, 0.22, True, 192, 1.0, 1.05)]),
    ("skin_guardian_tadakatsu_gold", "Solar Bastion Tadakatsu", "GUARDIAN", "guardian_tadakatsu_gold", 5,
     "Gilded Spear Fortress", "Forged in golden citadel flames with unbreakable crimson crests.", "guardian_tadakatsu",
     [(75, 160, 0.22, 0.22, True, 44, 1.02, 1.06), (335, 35, 0.32, 0.22, True, 354, 1.05, 1.02)]),
    ("skin_guardian_elite_cobalt", "Sapphire Shield Warden", "GUARDIAN", "guardian_elite_cobalt", 4,
     "Azure Phalanx", "Royal sapphire citadel plate forged to hold any siege line.", "guardian_elite",
     [(280, 25, 0.22, 0.22, True, 214, 1.04, 1.03)]),
    ("skin_guardian_cavalry_emerald", "Verdant Lance Sentinel", "GUARDIAN", "guardian_cavalry_emerald", 4,
     "Jade Iron Charger", "Jade-armored heavy lancer charging through enchanted thickets.", "guardian_cavalry",
     [(250, 25, 0.24, 0.22, True, 146, 0.96, 1.02)]),

    # BERSERKER (+4 -> 8)
    ("skin_berserker_katsuie_inferno", "Inferno Demon Katsuie", "BERSERKER", "berserker_katsuie_inferno", 5,
     "Ember Halberd Oni", "Gold-plated berserker armor burning with crimson battle lust.", "berserker_katsuie",
     [(315, 25, 0.25, 0.22, True, 28, 1.05, 1.06), (185, 255, 0.22, 0.22, True, 354, 1.05, 1.0)]),
    ("skin_berserker_katsuie_abyss", "Abyssal Axe Katsuie", "BERSERKER", "berserker_katsuie_abyss", 4,
     "Void Cleaver", "Phantom amethyst halberd cleaving shadows across the frontline.", "berserker_katsuie",
     [(315, 25, 0.25, 0.22, True, 280, 1.04, 1.0), (185, 255, 0.22, 0.22, True, 354, 1.05, 1.0)]),
    ("skin_berserker_default_crimson", "Goldflame Warlord", "BERSERKER", "berserker_default_crimson", 4,
     "Solar Greataxe", "Cobalt ironplate ablaze with molten sunfire.", "berserker_default",
     [(325, 30, 0.26, 0.22, True, 36, 1.05, 1.08), (190, 255, 0.22, 0.22, True, 212, 1.04, 1.0)]),
    ("skin_berserker_werewolf_blood", "Bloodmoon Dire Ravager", "BERSERKER", "berserker_werewolf_blood", 5,
     "Crimson Moon Fang", "Red-furred alpha beast bathed in crimson eclipse fury.", "berserker_werewolf",
     [(185, 285, 0.20, 0.22, True, 354, 1.06, 1.04)]),

    # ROGUE (+4 -> 8)
    ("skin_rogue_sarutobi_jade", "Jade Tempest Sarutobi", "ROGUE", "rogue_sarutobi_jade", 5,
     "Emerald Whirlwind", "Jade wind shinobi dashing beside his obsidian crow companion.", "rogue_sarutobi",
     [(340, 50, 0.28, 0.22, True, 148, 0.95, 1.02)]),
    ("skin_rogue_sarutobi_cobalt", "Azure Gale Sarutobi", "ROGUE", "rogue_sarutobi_cobalt", 4,
     "Sapphire Cyclone", "Lightning-blue wind shinobi summoning spinning sky vortices.", "rogue_sarutobi",
     [(340, 50, 0.28, 0.22, True, 206, 1.04, 1.04), (52, 165, 0.25, 0.22, True, 206, 1.04, 1.04)]),
    ("skin_rogue_hanzo_crimson", "Scarlet Shadow Hanzo", "ROGUE", "rogue_hanzo_crimson", 5,
     "Blood-Mist Ninja", "Master assassin in blood-crimson garb emerging from red smoke.", "rogue_hanzo",
     [(15, 60, 0.34, 0.24, True, 352, 1.06, 1.0), (230, 290, 0.22, 0.22, True, 348, 1.04, 1.0)]),
    ("skin_rogue_goemon_emerald", "Emerald Phantom Goemon", "ROGUE", "rogue_goemon_emerald", 4,
     "Jade Night-Thief", "Velvet emerald shinobi striking swiftly under moonlit eaves.", "rogue_goemon",
     [(320, 30, 0.25, 0.22, True, 152, 0.96, 1.02)]),

    # ASSASSIN (+4 -> 8)
    ("skin_assassin_gennosuke_crimson", "Scarlet Shadow Gennosuke", "ASSASSIN", "assassin_gennosuke_crimson", 5,
     "Crimson Iga Eye", "Scarlet-robed ninja unleashing blood-red iaido slashes.", "assassin_gennosuke",
     [(185, 265, 0.22, 0.22, True, 352, 1.05, 1.02)]),
    ("skin_assassin_okita_crimson", "Blood Blossom Okita", "ASSASSIN", "assassin_okita_crimson", 5,
     "Crimson Petal First-Captain", "Sweeps autumn blood-petals along every razor-sharp lunge.", "assassin_okita",
     [(55, 165, 0.22, 0.22, True, 348, 1.02, 1.04)]),
    ("skin_assassin_default_violet", "Twilight Blade Ronin", "ASSASSIN", "assassin_default_violet", 4,
     "Dusk Venom Blade", "Violet-cloaked nightstalker veiled in amethyst shadow mist.", "assassin_default",
     [(175, 255, 0.22, 0.22, True, 278, 1.02, 1.02)]),
    ("skin_assassin_pirate_emerald", "Jade Corsair Assassin", "ASSASSIN", "assassin_pirate_emerald", 3,
     "Sea-Jade Cutlass", "Jade coat and gilded blade forged for swift dual ambushes.", "assassin_pirate",
     [(185, 250, 0.22, 0.22, True, 156, 0.96, 1.02), (335, 30, 0.35, 0.25, True, 44, 1.04, 1.06)]),

    # HUNTER (+3 -> 8)
    ("skin_hunter_saika_azure", "Azure Volt Saika", "HUNTER", "hunter_saika_azure", 5,
     "Sapphire Fusilier", "Fires supercharged azure plasma volleys from twin pistols.", "hunter_saika",
     [(335, 52, 0.28, 0.22, True, 200, 1.0, 1.04)]),
    ("skin_hunter_hawkeye_cobalt", "Frostwind Hawkeye", "HUNTER", "hunter_hawkeye_cobalt", 4,
     "Glacier Falconer", "Ice-blue coat sharp-shooter loosing piercing frost bolts.", "hunter_hawkeye",
     [(320, 35, 0.26, 0.22, True, 198, 1.02, 1.04)]),
    ("skin_hunter_musketeer_emerald", "Verdant Dragoon Musketeer", "HUNTER", "hunter_musketeer_emerald", 4,
     "Forest Ranger Carbine", "Emerald-plumed sharpshooter guarding frontier trails.", "hunter_musketeer",
     [(325, 50, 0.26, 0.22, True, 148, 0.96, 1.02)]),

    # MAGE (+4 -> 8)
    ("skin_mage_neptune_sakura", "Sakura Cyber Neptune", "MAGE", "mage_neptune_sakura", 5,
     "Blossom CPU Sorceress", "Cherry-pink processor gear summoning a radiant golden cyberblade.", "mage_neptune",
     [(215, 315, 0.22, 0.22, True, 326, 1.0, 1.04), (170, 214, 0.25, 0.25, True, 44, 1.0, 1.05)]),
    ("skin_mage_neptune_cobalt", "Astral Cobalt Neptune", "MAGE", "mage_neptune_cobalt", 4,
     "Sapphire Dimension Mage", "Royal cobalt tunic channeling cyan arcane circuits.", "mage_neptune",
     [(245, 335, 0.22, 0.22, True, 214, 1.02, 1.02)]),
    ("skin_mage_warden_frost", "Glacier Arcane Warden", "MAGE", "mage_warden_frost", 4,
     "Rimefire Invoker", "Frozen sapphire robes casting piercing ice-comet rings.", "mage_warden",
     [(335, 40, 0.28, 0.22, True, 196, 1.02, 1.06)]),
    ("skin_mage_musketeer_crimson", "Crimson Spell-Gunner", "MAGE", "mage_musketeer_crimson", 4,
     "Ruby Mana Fusilier", "Scarlet battlemage infusing arcane bolts into enchanted barrels.", "mage_musketeer",
     [(195, 255, 0.22, 0.22, True, 352, 1.04, 1.02)]),

    # ARCHMAGE (+4 -> 8)
    ("skin_archmage_noire_frost", "Glacier Astral Noire", "ARCHMAGE", "archmage_noire_frost", 5,
     "Frost Queen of Lastation", "Ice-blue blade arcs weaving a radiant frozen star halo.", "archmage_noire",
     [(220, 358, 0.20, 0.22, True, 198, 0.95, 1.05)]),
    ("skin_archmage_noire_crimson", "Crimson Comet Noire", "ARCHMAGE", "archmage_noire_crimson", 5,
     "Scarlet Starlight Empress", "Deep crimson robes slicing radiant scarlet crescent seals.", "archmage_noire",
     [(215, 285, 0.20, 0.22, True, 352, 1.04, 1.02)]),
    ("skin_archmage_default_crimson", "Scarlet Grand Magus", "ARCHMAGE", "archmage_default_crimson", 4,
     "Pyre Codex Sovereign", "Ruby-robed high archmage channeling blistering crimson storms.", "archmage_default",
     [(170, 300, 0.20, 0.22, True, 354, 1.05, 1.04)]),
    ("skin_archmage_default_emerald", "Jade Starlight Archmage", "ARCHMAGE", "archmage_default_emerald", 4,
     "Verdant Astral Sage", "Emerald sigil robes bending pure emerald ether rays.", "archmage_default",
     [(170, 300, 0.20, 0.22, True, 152, 0.95, 1.02)]),

    # WARLOCK (+4 -> 8)
    ("skin_warlock_oichi_emerald", "Spectral Emerald Oichi", "WARLOCK", "warlock_oichi_emerald", 5,
     "Jade Phantom Oracle", "Calls forth shadowy jade wisps and spectral emerald hands.", "warlock_oichi",
     [(250, 355, 0.22, 0.22, True, 150, 0.95, 1.04)]),
    ("skin_warlock_oichi_crimson", "Blood Pact Oichi", "WARLOCK", "warlock_oichi_crimson", 4,
     "Scarlet Curse Maiden", "Weaves dark crimson hexes beneath an eerie blood-moon shroud.", "warlock_oichi",
     [(250, 345, 0.22, 0.22, True, 352, 1.05, 1.02)]),
    ("skin_warlock_puppet_frost", "Frost Hex Puppeteer", "WARLOCK", "warlock_puppet_frost", 4,
     "Glacier Soul-Binder", "Rime-chilled marionette strings binding spectral frost totems.", "warlock_puppet",
     [(255, 345, 0.22, 0.22, True, 195, 1.0, 1.05)]),
    ("skin_warlock_karakuri_violet", "Void Karakuri Necromancer", "WARLOCK", "warlock_karakuri_violet", 5,
     "Amethyst Automaton Seer", "Arcane clockwork warlock glowing with abyssal violet flames.", "warlock_karakuri",
     [(340, 85, 0.28, 0.22, True, 282, 1.04, 1.02)]),

    # DEATH_KNIGHT (+4 -> 8)
    ("skin_death_knight_kurozonae_frost", "Glacial Reaper Kurozonae", "DEATH_KNIGHT", "death_knight_kurozonae_frost", 5,
     "Frozen Dread Vanguard", "Death-frost cavalry cleaving ice crescents atop a glacial charger.", "death_knight_kurozonae",
     [(0, 55, 0.36, 0.25, True, 195, 1.02, 1.05), (240, 320, 0.22, 0.22, True, 255, 0.95, 1.05)]),
    ("skin_death_knight_horseman_frost", "Lich Rider Kurokishi", "DEATH_KNIGHT", "death_knight_horseman_frost", 5,
     "Rimewraith Horseman", "Eerie blue soulfire blazing across the undead nightmare steed.", "death_knight_horseman",
     [(325, 50, 0.25, 0.22, True, 196, 1.02, 1.04)]),
    ("skin_death_knight_horseman_plague", "Blightfire Pale Rider", "DEATH_KNIGHT", "death_knight_horseman_plague", 4,
     "Toxic Grave Cavalier", "Sickly jade necromantic flames trailing an armored warhorse.", "death_knight_horseman",
     [(325, 50, 0.25, 0.22, True, 138, 1.02, 1.02)]),
    ("skin_death_knight_bandit_crimson", "Crimson Dread Knight", "DEATH_KNIGHT", "death_knight_bandit_crimson", 3,
     "Bloodsteel Marauder", "Scarlet-forged cursed plate harvesting vitality on every swing.", "death_knight_bandit",
     [(195, 255, 0.22, 0.22, True, 352, 1.05, 1.02)]),

    # DEMON_HUNTER (+4 -> 8)
    ("skin_demon_hunter_masamune_eclipse", "Eclipse Masamune", "DEMON_HUNTER", "demon_hunter_masamune_eclipse", 5,
     "Crimson-Moon Dragon Slayer", "Violet crescent helm and blazing crimson six-clawed slash arcs.", "demon_hunter_masamune",
     [(180, 260, 0.20, 0.22, True, 352, 1.08, 1.02), (12, 55, 0.42, 0.30, True, 285, 1.05, 1.04)]),
    ("skin_demon_hunter_masamune_fel", "Fel Flame Masamune", "DEMON_HUNTER", "demon_hunter_masamune_fel", 5,
     "Verdant Abyss Slayer", "Wields venomous emerald fel-fire across six spectral claws.", "demon_hunter_masamune",
     [(180, 260, 0.20, 0.22, True, 146, 1.02, 1.02), (12, 55, 0.42, 0.30, True, 162, 1.04, 1.04)]),
    ("skin_demon_hunter_default_crimson", "Bloodhunter Nightblade", "DEMON_HUNTER", "demon_hunter_default_crimson", 4,
     "Scarlet Fiend Stalker", "Cursed crimson glaives and horned demon wings dyed in bloodfire.", "demon_hunter_default",
     [(200, 325, 0.20, 0.22, True, 352, 1.05, 1.02)]),
    ("skin_demon_hunter_default_emerald", "Fel-Rift Slayer", "DEMON_HUNTER", "demon_hunter_default_emerald", 4,
     "Emerald Demonbane", "Pure emerald fel-magic coursing through demonic shadow blades.", "demon_hunter_default",
     [(200, 325, 0.20, 0.22, True, 145, 0.98, 1.02)]),

    # PRIEST (+3 -> 8)
    ("skin_priest_vert_sakura", "Sakura Blossom Vert", "PRIEST", "priest_vert_sakura", 5,
     "Blossom Goddess Oracle", "Graceful rose-gold vestments calling healing cherry storms.", "priest_vert",
     [(80, 225, 0.22, 0.22, True, 330, 0.96, 1.05)]),
    ("skin_priest_missionary_azure", "Sapphire Cleric Seraph", "PRIEST", "priest_missionary_azure", 4,
     "Azure Temple Healer", "Sky-blue sanctuary robes mending allies with calm water grace.", "priest_missionary",
     [(325, 25, 0.26, 0.22, True, 208, 1.02, 1.04)]),
    ("skin_priest_princess_emerald", "Emerald Astral Princess", "PRIEST", "priest_princess_emerald", 4,
     "Jade Shrine Dancer", "Lush emerald silks shimmering beside sacred restorative lotus seals.", "priest_princess",
     [(285, 355, 0.20, 0.22, True, 152, 0.95, 1.02)]),

    # PALADIN (+4 -> 8)
    ("skin_paladin_satake_cobalt", "Celestial Azure Satake", "PALADIN", "paladin_satake_cobalt", 5,
     "Sapphire Lightning Knight", "Commands blinding azure lightning bursts from a hallowed katana.", "paladin_satake",
     [(335, 52, 0.26, 0.22, True, 208, 1.02, 1.04)]),
    ("skin_paladin_holybeast_shadow", "Abyssal Panther Cavalier", "PALADIN", "paladin_holybeast_shadow", 5,
     "Violet Flame Rider", "Charges atop a phantom violet-flamed beast with crimson cape.", "paladin_holybeast",
     [(18, 62, 0.28, 0.24, True, 280, 1.0, 1.0)]),
    ("skin_paladin_harada_cobalt", "Azure Oathkeeper Harada", "PALADIN", "paladin_harada_cobalt", 4,
     "Sapphire Spear Templar", "Sky-forged cobalt spear vanguard sworn to shield the realm.", "paladin_harada",
     [(325, 25, 0.25, 0.22, True, 214, 1.02, 1.04)]),
    ("skin_paladin_default_emerald", "Verdant Crusade Paladin", "PALADIN", "paladin_default_emerald", 4,
     "Jade Sanctuary Blade", "Emerald sacred fire sanctifying every defensive strike.", "paladin_default",
     [(180, 250, 0.22, 0.22, True, 150, 0.96, 1.04)]),

    # DRUID (+3 -> 8)
    ("skin_druid_whitetiger_sakura", "Sakura Spirit Tiger", "DRUID", "druid_whitetiger_sakura", 5,
     "Blossom Byakko Avatar", "Cherry-blossom white tiger radiating gentle spring spirit flame.", "druid_whitetiger",
     [(175, 245, 0.22, 0.22, True, 328, 0.96, 1.06)]),
    ("skin_druid_tiger_cobalt", "Azure Fang Guardian", "DRUID", "druid_tiger_cobalt", 4,
     "Glacier Beast Shifter", "Frost-blue beast form leaping cleanly through enchanted woods.", "druid_tiger",
     [(340, 48, 0.30, 0.22, True, 202, 1.02, 1.04)]),
    ("skin_druid_default_emerald", "Emerald Grove Summoner", "DRUID", "druid_default_emerald", 4,
     "Verdant Inugami Warden", "Moss-emerald vestments channeling ancient woodland beasts.", "druid_default",
     [(255, 340, 0.22, 0.22, True, 146, 0.96, 1.02)]),

    # SHAMAN (+2 -> 8)
    ("skin_shaman_jinrai_gold", "Imperial Thunder Jinrai", "SHAMAN", "shaman_jinrai_gold", 5,
     "Golden Sky Rider", "Dazzling golden armor & thunderbolt arcs cleaving darkness.", "shaman_jinrai",
     [(170, 260, 0.20, 0.22, True, 44, 1.04, 1.06)]),
    ("skin_shaman_default_amethyst", "Astral Void Kitsune", "SHAMAN", "shaman_default_amethyst", 4,
     "Twilight Fox Oracle", "Deep amethyst spirit foxfire swirling inside golden shrine rings.", "shaman_default",
     [(265, 358, 0.22, 0.22, True, 272, 1.02, 1.0)]),

    # MONK (+3 -> 8)
    ("skin_monk_combosaint_cobalt", "Azure Chi Grandmaster", "MONK", "monk_combosaint_cobalt", 5,
     "Sapphire Lotus Fist", "Channels serene azure chi bursts into rapid martial palms.", "monk_combosaint",
     [(20, 85, 0.35, 0.25, True, 206, 1.02, 1.04)]),
    ("skin_monk_default_jade", "Emerald Ascetic Monk", "MONK", "monk_default_jade", 4,
     "Jade Lotus Striker", "Lush jade vestments channeling tranquil forest ki blasts.", "monk_default",
     [(300, 55, 0.28, 0.22, True, 148, 0.96, 1.02)]),
    ("skin_monk_toudou_crimson", "Scarlet Spear Toudou", "MONK", "monk_toudou_crimson", 4,
     "Blazing Eighth-Captain", "Fiery scarlet garb vaulting swiftly across lightning lances.", "monk_toudou",
     [(15, 55, 0.36, 0.25, True, 354, 1.06, 1.02), (200, 250, 0.22, 0.22, True, 352, 1.04, 1.0)]),

    # EVOKER (+3 -> 8)
    ("skin_evoker_default_crimson", "Crimson Dragonheart", "EVOKER", "evoker_default_crimson", 5,
     "Scarlet Wyrm Summoner", "Ruby dragon robes breathing incandescent crimson breath.", "evoker_default",
     [(90, 185, 0.22, 0.22, True, 354, 1.05, 1.04)]),
    ("skin_evoker_bontenmaru_emerald", "Jade Tempest Bontenmaru", "EVOKER", "evoker_bontenmaru_emerald", 5,
     "Emerald Dragon Prince", "Verdant dragonwings summoning radiant jade crescent gales.", "evoker_bontenmaru",
     [(175, 250, 0.22, 0.22, True, 148, 0.98, 1.04)]),
    ("skin_evoker_pegasus_crimson", "Crimson Sky Pegasus", "EVOKER", "evoker_pegasus_crimson", 4,
     "Solar Wing Rider", "Vermilion-plumed sky steed streaking blazing comets overhead.", "evoker_pegasus",
     [(195, 270, 0.22, 0.22, True, 6, 1.04, 1.04)]),

    # ==============================================================
    # WAVE 3: EXPANSION TO 12 SKINS PER CLASS (+4 PER CLASS = +68 -> 204 TOTAL)
    # ==============================================================
    # WARRIOR (+4 -> 12)
    ("skin_warrior_musashi_crimson", "Crimson Duelist Musashi", "WARRIOR", "warrior_musashi_crimson", 5,
     "Scarlet Twin-Blade", "Dual ruby-flamed katanas burning with Niten fury.", "warrior_musashi",
     [(180, 275, 0.22, 0.22, True, 354, 1.06, 1.04)]),
    ("skin_warrior_musashi_azure", "Frostwave Musashi", "WARRIOR", "warrior_musashi_azure", 4,
     "Glacial Sword Saint", "Ice-blue double blades cleaving wintry cross-slashes.", "warrior_musashi",
     [(330, 20, 0.35, 0.25, True, 198, 1.04, 1.05), (240, 315, 0.22, 0.22, True, 208, 1.02, 1.04)]),
    ("skin_warrior_hijikata_emerald", "Jade Demon Hijikata", "WARRIOR", "warrior_hijikata_emerald", 4,
     "Emerald Vice-Captain", "Emerald spirit aura circling twin Shinsengumi steel.", "warrior_hijikata",
     [(245, 320, 0.22, 0.22, True, 150, 0.98, 1.04)]),
    ("skin_warrior_saito_crimson", "Blood-Moon Wolf Saito", "WARRIOR", "warrior_saito_crimson", 3,
     "Scarlet Gatotsu Master", "Red lightning arcs bursting across every forward lunge.", "warrior_saito",
     [(165, 240, 0.20, 0.22, True, 352, 1.06, 1.02)]),

    # GUARDIAN (+4 -> 12)
    ("skin_guardian_default_crimson", "Crimson Vanguard Titan", "GUARDIAN", "guardian_default_crimson", 4,
     "Scarlet Bulwark", "Molten ruby armor standing firm against dragon fire.", "guardian_default",
     [(175, 255, 0.20, 0.22, True, 354, 1.05, 1.02)]),
    ("skin_guardian_elite_emerald", "Emerald Ironclad Sentinel", "GUARDIAN", "guardian_elite_emerald", 3,
     "Moss-Steel Bastion", "Emerald shieldwall guard defending Kamigawa's stone gates.", "guardian_elite",
     [(280, 25, 0.22, 0.22, True, 146, 0.96, 1.02)]),
    ("skin_guardian_cavalry_gold", "Golden Sovereign Lancer", "GUARDIAN", "guardian_cavalry_gold", 5,
     "Aurelian Horseman", "Solar gold lance barding trampling hostile lines.", "guardian_cavalry",
     [(250, 25, 0.24, 0.22, True, 44, 1.04, 1.06)]),
    ("skin_guardian_tadakatsu_crimson", "Inferno Dragon Tadakatsu", "GUARDIAN", "guardian_tadakatsu_crimson", 5,
     "Crimson Dragonfly Pike", "Scorching crimson gale erupting from Honda's legendary pike.", "guardian_tadakatsu",
     [(75, 160, 0.22, 0.22, True, 352, 1.06, 1.03)]),

    # BERSERKER (+4 -> 12)
    ("skin_berserker_katsuie_frost", "Glacial Cleaver Katsuie", "BERSERKER", "berserker_katsuie_frost", 4,
     "Frostbite Halberdier", "Icy cerulean armor crushing frozen foes underfoot.", "berserker_katsuie",
     [(315, 25, 0.25, 0.22, True, 198, 1.02, 1.05), (185, 255, 0.22, 0.22, True, 208, 1.04, 1.02)]),
    ("skin_berserker_default_emerald", "Emerald Berserk Fang", "BERSERKER", "berserker_default_emerald", 3,
     "Jade War-Axe", "Wild jade warpaint & axe aura roaring across frontiers.", "berserker_default",
     [(325, 30, 0.26, 0.22, True, 148, 0.96, 1.04)]),
    ("skin_berserker_saint_violet", "Amethyst Crusader Fury", "BERSERKER", "berserker_saint_violet", 4,
     "Dusk Breaker", "Dark violet war-crest channeling berserk tempest slashes.", "berserker_saint",
     [(20, 62, 0.28, 0.22, True, 278, 1.02, 1.0)]),
    ("skin_berserker_werewolf_frost", "Frostfang Silver Lycan", "BERSERKER", "berserker_werewolf_frost", 5,
     "Glacial Lupine Oni", "Rime-chilled silver-blue wolf mauling enemies in blizzards.", "berserker_werewolf",
     [(185, 285, 0.20, 0.22, True, 196, 1.04, 1.06)]),

    # ROGUE (+4 -> 12)
    ("skin_rogue_sarutobi_crimson", "Crimson Gale Sarutobi", "ROGUE", "rogue_sarutobi_crimson", 5,
     "Blood-Wind Ninja", "Scarlet cyclone jutsu tearing across the battlefield.", "rogue_sarutobi",
     [(52, 165, 0.25, 0.22, True, 354, 1.06, 1.04)]),
    ("skin_rogue_hanzo_emerald", "Verdant Phantom Hanzo", "ROGUE", "rogue_hanzo_emerald", 4,
     "Jade Mist Assassin", "Forest-emerald cloak vanishing into bamboo canopies.", "rogue_hanzo",
     [(15, 60, 0.34, 0.24, True, 146, 0.96, 1.02), (230, 290, 0.22, 0.22, True, 152, 0.96, 1.02)]),
    ("skin_rogue_goemon_cobalt", "Sapphire Thief Goemon", "ROGUE", "rogue_goemon_cobalt", 4,
     "Cobalt Smoke Outlaw", "Sapphire shinobi leaping with azure smoke bombs.", "rogue_goemon",
     [(320, 30, 0.25, 0.22, True, 212, 1.04, 1.04)]),
    ("skin_rogue_default_gold", "Gilded Shadow Bandit", "ROGUE", "rogue_default_gold", 3,
     "Solar Blade Trickster", "Sunlit amber tunic darting behind enemy guards.", "rogue_default",
     [(175, 315, 0.22, 0.22, True, 44, 1.04, 1.06)]),

    # ASSASSIN (+4 -> 12)
    ("skin_assassin_gennosuke_emerald", "Venom Eye Gennosuke", "ASSASSIN", "assassin_gennosuke_emerald", 5,
     "Jade Koga Master", "Emerald mist slashes radiating deadly Kouga gaze.", "assassin_gennosuke",
     [(185, 265, 0.22, 0.22, True, 148, 0.98, 1.04)]),
    ("skin_assassin_okita_sakura", "Sakura Petal Okita", "ASSASSIN", "assassin_okita_sakura", 5,
     "Spring Blade Captain", "Dances inside rosy blossom eddies with blinding iaido.", "assassin_okita",
     [(55, 165, 0.22, 0.22, True, 326, 0.96, 1.06)]),
    ("skin_assassin_default_crimson", "Crimson Viper Ninja", "ASSASSIN", "assassin_default_crimson", 4,
     "Ruby Kunai Shadow", "Scarlet shinobi garb trailing blood-red kunai ribbons.", "assassin_default",
     [(175, 255, 0.22, 0.22, True, 354, 1.05, 1.02)]),
    ("skin_assassin_pirate_crimson", "Crimson Corsair Cutlass", "ASSASSIN", "assassin_pirate_crimson", 3,
     "Ruby Sea-Wolf", "Burgundy coat raiding coastal vessels at dusk.", "assassin_pirate",
     [(185, 250, 0.22, 0.22, True, 352, 1.04, 1.02)]),

    # HUNTER (+4 -> 12)
    ("skin_hunter_saika_emerald", "Emerald Sniper Saika", "HUNTER", "hunter_saika_emerald", 5,
     "Jade Mercenary Gunner", "Verdant tracer volleys piercing heavily armored foes.", "hunter_saika",
     [(335, 52, 0.28, 0.22, True, 148, 0.96, 1.04)]),
    ("skin_hunter_saika_violet", "Amethyst Volt Saika", "HUNTER", "hunter_saika_violet", 4,
     "Nightfire Gunslinger", "Void-amethyst powder bursts illuminating night skies.", "hunter_saika",
     [(335, 52, 0.28, 0.22, True, 278, 1.02, 1.04)]),
    ("skin_hunter_hawkeye_emerald", "Forest Ranger Hawkeye", "HUNTER", "hunter_hawkeye_emerald", 4,
     "Emerald Longbowman", "Verdant feathered hat & emerald bowstring aura.", "hunter_hawkeye",
     [(320, 35, 0.26, 0.22, True, 146, 0.96, 1.02)]),
    ("skin_hunter_greenwind_gold", "Solar Gale Archer", "HUNTER", "hunter_greenwind_gold", 3,
     "Golden Wind Marksman", "Radiant golden gale-feather cloak speeding arrow volleys.", "hunter_greenwind",
     [(165, 225, 0.22, 0.22, True, 44, 1.04, 1.06)]),

    # MAGE (+4 -> 12)
    ("skin_mage_neptune_emerald", "Emerald Cyber Neptune", "MAGE", "mage_neptune_emerald", 5,
     "Jade Processor Mage", "Viridian processor blade glowing with emerald data streams.", "mage_neptune",
     [(215, 315, 0.22, 0.22, True, 148, 0.96, 1.04), (170, 214, 0.25, 0.25, True, 162, 0.98, 1.04)]),
    ("skin_mage_neptune_gold", "Solar Gold Neptune", "MAGE", "mage_neptune_gold", 4,
     "Aurelian Star Mage", "Golden starlight tunic calling radiant solar cyber-swords.", "mage_neptune",
     [(215, 315, 0.22, 0.22, True, 44, 1.02, 1.06)]),
    ("skin_mage_default_crimson", "Pyromancer High Magus", "MAGE", "mage_default_crimson", 3,
     "Ruby Elemental Caster", "Crimson arcane cloak crackling with ember sparks.", "mage_default",
     [(200, 260, 0.22, 0.22, True, 354, 1.04, 1.02)]),
    ("skin_mage_warden_emerald", "Verdant Arcane Warden", "MAGE", "mage_warden_emerald", 4,
     "Jade Grimoire Keeper", "Emerald mystic wings unleashing verdant ether rings.", "mage_warden",
     [(335, 40, 0.28, 0.22, True, 148, 0.96, 1.04)]),

    # ARCHMAGE (+4 -> 12)
    ("skin_archmage_noire_emerald", "Emerald Astral Noire", "ARCHMAGE", "archmage_noire_emerald", 5,
     "Jade Star Empress", "Viridian astral blade drawing emerald moon haloes.", "archmage_noire",
     [(215, 358, 0.20, 0.22, True, 148, 0.96, 1.05)]),
    ("skin_archmage_noire_sakura", "Sakura Starlight Noire", "ARCHMAGE", "archmage_noire_sakura", 5,
     "Rosy Goddess Archmage", "Blossom-pink magic halo orbiting an ornate sakura saber.", "archmage_noire",
     [(215, 290, 0.20, 0.22, True, 326, 0.98, 1.06)]),
    ("skin_archmage_miko_azure", "Azure Shrine Archmage", "ARCHMAGE", "archmage_miko_azure", 4,
     "Celestial Rain Sorceress", "Sky-blue shrine robes chanting tidal arcane hymns.", "archmage_miko",
     [(325, 25, 0.26, 0.22, True, 206, 1.02, 1.04)]),
    ("skin_archmage_default_gold", "Solar Sovereign Magus", "ARCHMAGE", "archmage_default_gold", 4,
     "Suncrest High Wizard", "Dazzling gold vestments pouring pure light meteors.", "archmage_default",
     [(170, 300, 0.20, 0.22, True, 44, 1.04, 1.06)]),

    # WARLOCK (+4 -> 12)
    ("skin_warlock_oichi_frost", "Glacial Shade Oichi", "WARLOCK", "warlock_oichi_frost", 5,
     "Frostwraith Medium", "Icy blue spirit fog drifting around dark warlock silks.", "warlock_oichi",
     [(250, 355, 0.22, 0.22, True, 198, 1.02, 1.05)]),
    ("skin_warlock_oichi_gold", "Gilded Curse Oichi", "WARLOCK", "warlock_oichi_gold", 4,
     "Sunless Gold Hexer", "Cursed amber seals binding ancient phantom hands.", "warlock_oichi",
     [(250, 355, 0.22, 0.22, True, 42, 1.02, 1.04)]),
    ("skin_warlock_puppet_crimson", "Crimson Marionette Warlock", "WARLOCK", "warlock_puppet_crimson", 4,
     "Blood-String Conjurer", "Scarlet fox mask puppeting bloodfire shikigami.", "warlock_puppet",
     [(255, 345, 0.22, 0.22, True, 352, 1.05, 1.02)]),
    ("skin_warlock_karakuri_emerald", "Plague Karakuri Binder", "WARLOCK", "warlock_karakuri_emerald", 3,
     "Verdant Dollmaker", "Toxic jade energy pulsing through enchanted puppet strings.", "warlock_karakuri",
     [(340, 85, 0.28, 0.22, True, 144, 0.98, 1.02)]),

    # DEATH_KNIGHT (+4 -> 12)
    ("skin_death_knight_kurozonae_crimson", "Bloodfire Kurozonae", "DEATH_KNIGHT", "death_knight_kurozonae_crimson", 5,
     "Scarlet Dread Charger", "Crimson demonic cavalry galloping through ember storms.", "death_knight_kurozonae",
     [(240, 320, 0.22, 0.22, True, 354, 1.06, 1.04)]),
    ("skin_death_knight_kurozonae_emerald", "Plagueblade Kurozonae", "DEATH_KNIGHT", "death_knight_kurozonae_emerald", 4,
     "Blighted Iron Rider", "Emerald unholy aura creeping over obsidian horseplate.", "death_knight_kurozonae",
     [(0, 55, 0.36, 0.25, True, 142, 1.0, 1.02), (240, 320, 0.22, 0.22, True, 152, 0.98, 1.02)]),
    ("skin_death_knight_horseman_violet", "Void Nightmare Horseman", "DEATH_KNIGHT", "death_knight_horseman_violet", 5,
     "Abyssal Dullahan", "Phantom amethyst hellfire surging across dark cavalry.", "death_knight_horseman",
     [(325, 50, 0.25, 0.22, True, 278, 1.02, 1.02)]),
    ("skin_death_knight_default_gold", "Gilded Fallen Paladin", "DEATH_KNIGHT", "death_knight_default_gold", 4,
     "Ashen Crown Knight", "Gold-etched cursed armor swinging heavy runic blades.", "death_knight_default",
     [(330, 35, 0.26, 0.22, True, 42, 1.04, 1.05)]),

    # DEMON_HUNTER (+4 -> 12)
    ("skin_demon_hunter_masamune_frost", "Glacier Fang Masamune", "DEMON_HUNTER", "demon_hunter_masamune_frost", 5,
     "Frost-Dragon Slayer", "Sapphire six-clawed wyrm arcs tearing icy rifts.", "demon_hunter_masamune",
     [(12, 55, 0.42, 0.30, True, 196, 1.04, 1.06)]),
    ("skin_demon_hunter_masamune_gold", "Solar Dragon Masamune", "DEMON_HUNTER", "demon_hunter_masamune_gold", 5,
     "Golden One-Eyed Demon", "Blinding golden crescent bursts erupting from six claws.", "demon_hunter_masamune",
     [(180, 260, 0.20, 0.22, True, 44, 1.04, 1.06)]),
    ("skin_demon_hunter_default_frost", "Rimeblade Fiend Hunter", "DEMON_HUNTER", "demon_hunter_default_frost", 4,
     "Glacial Wing Stalker", "Cryo-blue spirit blades shimmering inside dark wings.", "demon_hunter_default",
     [(200, 325, 0.20, 0.22, True, 196, 1.02, 1.04)]),
    ("skin_demon_hunter_demon_sakura", "Sakura Abyss Warblade", "DEMON_HUNTER", "demon_hunter_demon_sakura", 4,
     "Blossom Fiend", "Sakura-tinted demon hunter cloaked in rose ether mist.", "demon_hunter_demon",
     [(170, 230, 0.22, 0.22, True, 326, 0.96, 1.06)]),

    # PRIEST (+4 -> 12)
    ("skin_priest_vert_cobalt", "Sapphire Spear Vert", "PRIEST", "priest_vert_cobalt", 5,
     "Azure Wind Seraph", "Sky-sapphire lance weaving glowing blue sanctuary barriers.", "priest_vert",
     [(80, 225, 0.22, 0.22, True, 208, 1.04, 1.04)]),
    ("skin_priest_vert_gold", "Aurelian Goddess Vert", "PRIEST", "priest_vert_gold", 5,
     "Dawnlight Oracle", "Radiant golden spear vestments blessing allies with hope.", "priest_vert",
     [(80, 225, 0.22, 0.22, True, 44, 1.04, 1.06)]),
    ("skin_priest_miko_jade", "Verdant Shrine Miko", "PRIEST", "priest_miko_jade", 4,
     "Grove Bow Maiden", "Emerald hakama and celestial jade bow healing vanguard squads.", "priest",
     [(325, 18, 0.35, 0.22, True, 150, 0.96, 1.04)]),
    ("skin_priest_princess_sakura", "Sakura Blossom Princess", "PRIEST", "priest_princess_sakura", 4,
     "Spring Fan Maiden", "Rosy cherry-blossom silks fluttering beside healing lotus seals.", "priest_princess",
     [(285, 355, 0.20, 0.22, True, 336, 0.98, 1.06)]),

    # PALADIN (+4 -> 12)
    ("skin_paladin_satake_crimson", "Crimson Thunderbolt Satake", "PALADIN", "paladin_satake_crimson", 5,
     "Scarlet Lightning Paladin", "Ignites crimson thunder strikes across righteous battlegrounds.", "paladin_satake",
     [(335, 52, 0.26, 0.22, True, 354, 1.05, 1.04)]),
    ("skin_paladin_satake_emerald", "Emerald Lightning Satake", "PALADIN", "paladin_satake_emerald", 4,
     "Jade Judgement Cavalier", "Tempest emerald bolts crackling off sacred blade arcs.", "paladin_satake",
     [(335, 52, 0.26, 0.22, True, 148, 0.98, 1.04)]),
    ("skin_paladin_holybeast_frost", "Glacial Beast Cavalier", "PALADIN", "paladin_holybeast_frost", 5,
     "Rimefang Steed", "Rides an ice-flamed divine tiger blazing with glacier fury.", "paladin_holybeast",
     [(18, 62, 0.28, 0.24, True, 198, 1.02, 1.05)]),
    ("skin_paladin_harada_emerald", "Jade Lance Harada", "PALADIN", "paladin_harada_emerald", 3,
     "Verdant Spear Knight", "Emerald flame lance standing resolute beside wounded allies.", "paladin_harada",
     [(325, 25, 0.25, 0.22, True, 148, 0.96, 1.02)]),

    # DRUID (+4 -> 12)
    ("skin_druid_jiraiya_cobalt", "Cobalt Toad Sage Jiraiya", "DRUID", "druid_jiraiya_cobalt", 5,
     "Azure Wave Hermit", "Sapphire waterfall scrolls surging around frog guardians.", "druid_jiraiya",
     [(0, 48, 0.62, 0.45, True, 206, 1.04, 1.04), (240, 325, 0.22, 0.22, True, 214, 1.0, 1.02)]),
    ("skin_druid_whitetiger_emerald", "Jade Spirit Tiger", "DRUID", "druid_whitetiger_emerald", 5,
     "Verdant Byakko Avatar", "Lush emerald tiger stripes blazing with forest sanctuary fire.", "druid_whitetiger",
     [(175, 245, 0.22, 0.22, True, 148, 0.98, 1.04)]),
    ("skin_druid_whitetiger_crimson", "Crimson Spirit Tiger", "DRUID", "druid_whitetiger_crimson", 4,
     "Autumn Fang Byakko", "Fiery vermilion stripes tearing through ancient beast trials.", "druid_whitetiger",
     [(175, 245, 0.22, 0.22, True, 354, 1.04, 1.04)]),
    ("skin_druid_tiger_violet", "Twilight Panther Druid", "DRUID", "druid_tiger_violet", 3,
     "Dusk Stalker Shifter", "Shadow-violet wild tiger bounding through moonlit glades.", "druid_tiger",
     [(340, 48, 0.30, 0.22, True, 278, 1.02, 1.02)]),

    # SHAMAN (+4 -> 12)
    ("skin_shaman_jinrai_emerald", "Jade Storm Jinrai", "SHAMAN", "shaman_jinrai_emerald", 5,
     "Verdant Gale Cavalry", "Emerald gale armor tearing cleanly through hostile ranks.", "shaman_jinrai",
     [(170, 260, 0.20, 0.22, True, 148, 0.98, 1.04)]),
    ("skin_shaman_jinrai_violet", "Abyssal Bolt Jinrai", "SHAMAN", "shaman_jinrai_violet", 4,
     "Twilight Storm Rider", "Deep violet thunderbolts arcing off twin storm gauntlets.", "shaman_jinrai",
     [(170, 260, 0.20, 0.22, True, 278, 1.04, 1.02)]),
    ("skin_shaman_blackclaw_gold", "Golden Claw Shaman", "SHAMAN", "shaman_blackclaw_gold", 5,
     "Solar Tiger Medium", "Blazing golden tiger aura shattering dark totemic seals.", "shaman_blackclaw",
     [(325, 28, 0.25, 0.22, True, 44, 1.04, 1.06)]),
    ("skin_shaman_default_cobalt", "Sapphire Fox Shrine", "SHAMAN", "shaman_default_cobalt", 4,
     "Azure Kitsune Oracle", "Cobalt foxfire lanterns swirling inside gilded spirit rings.", "shaman_default",
     [(265, 358, 0.22, 0.22, True, 206, 1.04, 1.04)]),

    # MONK (+4 -> 12)
    ("skin_monk_inshun_gold", "Solar Spear Inshun", "MONK", "monk_inshun_gold", 5,
     "Golden Cross-Spear", "Blinding golden lightning bursting from Hozoin lunges.", "monk_inshun",
     [(180, 265, 0.14, 0.22, True, 44, 1.15, 1.06)]),
    ("skin_monk_inshun_emerald", "Jade Thunderbolt Inshun", "MONK", "monk_inshun_emerald", 4,
     "Verdant Spear Prodigy", "Emerald lightning arcs flashing across soaring spear combos.", "monk_inshun",
     [(180, 265, 0.14, 0.22, True, 148, 1.12, 1.04)]),
    ("skin_monk_combosaint_crimson", "Blood-Chi Grandmaster", "MONK", "monk_combosaint_crimson", 5,
     "Scarlet Palm Saint", "Seismic crimson ki eruptions shattering stone shields.", "monk_combosaint",
     [(20, 85, 0.35, 0.25, True, 354, 1.06, 1.04)]),
    ("skin_monk_toudou_cobalt", "Sapphire Captain Toudou", "MONK", "monk_toudou_cobalt", 3,
     "Azure Vanguard Spear", "Cobalt haori rushing rapidly beside thunderous spears.", "monk_toudou",
     [(15, 55, 0.36, 0.25, True, 208, 1.04, 1.04)]),

    # EVOKER (+4 -> 12)
    ("skin_evoker_seiryu_emerald", "Emerald Wyrm Seiryu", "EVOKER", "evoker_seiryu_emerald", 5,
     "Jade Dragon General", "Verdant dragon breath roaring from Takeda crests.", "evoker_seiryu",
     [(175, 270, 0.22, 0.22, True, 148, 0.98, 1.04)]),
    ("skin_evoker_seiryu_gold", "Aurelian Wyrm Seiryu", "EVOKER", "evoker_seiryu_gold", 5,
     "Golden Dragon General", "Radiant golden wyrm aura soaring above celestial spires.", "evoker_seiryu",
     [(175, 270, 0.22, 0.22, True, 44, 1.04, 1.06)]),
    ("skin_evoker_bontenmaru_crimson", "Crimson Wing Bontenmaru", "EVOKER", "evoker_bontenmaru_crimson", 4,
     "Scarlet Dragon Prince", "Fiery scarlet dragonwings sweeping wide crescent blasts.", "evoker_bontenmaru",
     [(175, 250, 0.22, 0.22, True, 354, 1.06, 1.04)]),
    ("skin_evoker_pegasus_emerald", "Emerald Sky Pegasus", "EVOKER", "evoker_pegasus_emerald", 3,
     "Verdant Pegasus Rider", "Emerald wings gliding smoothly above sanctuary clouds.", "evoker_pegasus",
     [(195, 270, 0.22, 0.22, True, 148, 0.98, 1.04)]),
]


def clean_base_bleeds():
    for fol, cuts in BASE_RIGHT_CUTS.items():
        for fn, cut_x in cuts.items():
            p = CHARS_DIR / fol / fn
            if not p.exists():
                continue
            arr = np.array(Image.open(p).convert("RGBA"))
            removed = int((arr[:, cut_x:, 3] > 0).sum())
            if removed > 0:
                arr[:, cut_x:, :] = 0
                Image.fromarray(arr, "RGBA").save(p)
                print(f"Cleaned base bleed {fol}/{fn}: {removed}px (x>={cut_x})")
    for fol, cuts in BASE_LEFT_CUTS.items():
        for fn, cut_x in cuts.items():
            p = CHARS_DIR / fol / fn
            if not p.exists():
                continue
            arr = np.array(Image.open(p).convert("RGBA"))
            removed = int((arr[:, :cut_x, 3] > 0).sum())
            if removed > 0:
                arr[:, :cut_x, :] = 0
                Image.fromarray(arr, "RGBA").save(p)
                print(f"Cleaned left bleed {fol}/{fn}: {removed}px (x<{cut_x})")


def main():
    clean_base_bleeds()
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    all_frames = [f"idle_{i}.png" for i in range(4)] + [f"run_{i}.png" for i in range(4)] + [f"attack_{i}.png" for i in range(5)]

    for sid, name, cls, fol, rar, title, desc, base_fol, rules in CHROMA_SPECS:
        src_dir = CHARS_DIR / base_fol
        dst_dir = CHARS_DIR / fol
        dst_dir.mkdir(parents=True, exist_ok=True)
        for fn in all_frames:
            arr = np.array(Image.open(src_dir / fn).convert("RGBA"))
            Image.fromarray(remap_frame(arr, rules), "RGBA").save(dst_dir / fn)

    print(f"Generated {len(CHROMA_SPECS)} balanced chroma skins into {CHARS_DIR}")

    # Render compact verification sheets (12 skins per page, 5 key frames: idle_0, run_1, attack_1, attack_3, attack_4)
    key_frames = ["idle_0.png", "run_1.png", "attack_1.png", "attack_3.png", "attack_4.png"]
    cell_w, cell_h = 132, 128
    pad_x = 240
    per_page = 12
    pages = (len(CHROMA_SPECS) + per_page - 1) // per_page
    for pg in range(pages):
        chunk = CHROMA_SPECS[pg * per_page : (pg + 1) * per_page]
        sheet = Image.new("RGBA", (pad_x + len(key_frames) * cell_w, len(chunk) * cell_h), (15, 23, 42, 255))
        draw = ImageDraw.Draw(sheet)
        for r, (sid, name, cls, fol, rar, title, desc, base_fol, _) in enumerate(chunk):
            draw.text((8, r * cell_h + 44), f"{cls} | {name}", fill=(248, 250, 252, 255))
            draw.text((8, r * cell_h + 62), f"{fol} ({rar}*)", fill=(148, 163, 184, 255))
            for c, fn in enumerate(key_frames):
                im = Image.open(CHARS_DIR / fol / fn).convert("RGBA")
                px = pad_x + c * cell_w + (cell_w - im.width) // 2
                py = r * cell_h + (cell_h - im.height) // 2
                sheet.paste(im, (px, py), im)
                if r == 0:
                    draw.text((pad_x + c * cell_w + 38, 4), fn.replace(".png", ""), fill=(148, 163, 184, 255))
                draw.line([(pad_x + c * cell_w, r * cell_h), (pad_x + c * cell_w, (r + 1) * cell_h)], fill=(51, 65, 85, 255), width=1)
            draw.line([(0, (r + 1) * cell_h), (sheet.width, (r + 1) * cell_h)], fill=(51, 65, 85, 255), width=1)
        out_pg = PREVIEW_DIR / f"balanced_page_{pg + 1}.png"
        sheet.save(out_pg)
        print("Saved preview:", out_pg)


if __name__ == "__main__":
    main()
