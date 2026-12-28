// Special Pokémon groups that PokeAPI species data has no flag for
// (unlike is_legendary / is_mythical / is_baby), identified by
// National Dex number — fixed by Game Freak, safe to hardcode.

// Paradox Pokémon (Gen 9, Scarlet/Violet): 11 Ancient + 11 Future,
// including the box legendaries Koraidon and Miraidon.
const PARADOX_IDS = [
    984, // Great Tusk
    985, // Scream Tail
    986, // Brute Bonnet
    987, // Flutter Mane
    988, // Slither Wing
    989, // Sandy Shocks
    990, // Iron Treads
    991, // Iron Bundle
    992, // Iron Hands
    993, // Iron Jugulis
    994, // Iron Moth
    995, // Iron Thorns
    1005, // Roaring Moon
    1006, // Iron Valiant
    1007, // Koraidon
    1008, // Miraidon
    1009, // Walking Wake
    1010, // Iron Leaves
    1020, // Gouging Fire
    1021, // Raging Bolt
    1022, // Iron Boulder
    1023, // Iron Crown
];

const PARADOX_ID_SET = new Set(PARADOX_IDS);

function isParadox(id) {
    return PARADOX_ID_SET.has(Number(id));
}


// Regional forms are identified by the PokeAPI name suffix:
// rattata-alola, meowth-galar, growlithe-hisui, wooper-paldea,
// tauros-paldea-combat-breed, ...
const REGIONAL_SUFFIXES = [
    ["-alola", "alola"],
    ["-galar", "galar"],
    ["-hisui", "hisui"],
    ["-paldea", "paldea"],
];

// "rattata-alola" -> "alola"; "pikachu" -> null
function regionalRegion(name) {
    const slug = String(name || "").toLowerCase();

    for (const [suffix, region] of REGIONAL_SUFFIXES) {
        if (slug.includes(suffix)) {
            return region;
        }
    }

    return null;
}

function isRegional(name) {
    return regionalRegion(name) !== null;
}

// Ultra Beasts (Gen 7): 11 species from Ultra Space.
const ULTRA_BEAST_IDS = [
    793, // Nihilego
    794, // Buzzwole
    795, // Pheromosa
    796, // Xurkitree
    797, // Celesteela
    798, // Kartana
    799, // Guzzlord
    803, // Poipole
    804, // Naganadel
    805, // Stakataka
    806, // Blacephalon
];

const ULTRA_BEAST_ID_SET = new Set(ULTRA_BEAST_IDS);

function isUltraBeast(id) {
    return ULTRA_BEAST_ID_SET.has(Number(id));
}

// Gigantamax forms carry the PokeAPI name suffix "-gmax".
function isGigantamax(name) {
    return String(name || "").toLowerCase().includes("-gmax");
}

module.exports = {
    PARADOX_IDS,
    isParadox,
    regionalRegion,
    isRegional,
    ULTRA_BEAST_IDS,
    isUltraBeast,
    isGigantamax,
};
