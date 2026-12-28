const pokemonMetadataCache =
    require("../cache/pokemonMetadataCache");
const { isParadox, regionalRegion, isUltraBeast, isGigantamax } = require("../data/pokemonGroups");

// =========================================================
// NORMALIZE ARRAY
// =========================================================

function normalizeArray(value) {
    if (value === null || value === undefined) {
        return [];
    }

    if (Array.isArray(value)) {
        return value
            .map((item) =>
                String(item)
                    .trim()
                    .toLowerCase()
            )
            .filter(Boolean);
    }

    return String(value)
        .split(",")
        .map((item) =>
            item
                .trim()
                .toLowerCase()
        )
        .filter(Boolean);
}


// =========================================================
// NORMALIZE BOOLEAN
// =========================================================

function normalizeBoolean(value) {
    if (value === true || value === "true") {
        return true;
    }

    if (value === false || value === "false") {
        return false;
    }

    return null;
}


// =========================================================
// FILTER POKEMON
// =========================================================

async function filterPokemon(filters = {}) {

    const pokemonList =
        pokemonMetadataCache.getAll();

    console.log(
        `🔎 Filtering ${pokemonList.length} Pokémon`
    );

    console.log(
        "🔎 Filters:",
        filters
    );

    const result = [];


    // =====================================================
    // LOOP ALL POKEMON
    // =====================================================

    for (const metadata of pokemonList) {
        // =================================================
        // NAME
        // =================================================

        if (filters.name?.trim()) {
            const squash = (text) =>
                String(text).toLowerCase().replace(/[^a-z0-9]/g, "");
            const keyword = squash(filters.name);

            // Pure number (or "#25") searches by Pokédex number
            const dexMatch = filters.name.trim().match(/^#?(\d+)$/);

            if (dexMatch) {
                if (Number(metadata.id) !== Number(dexMatch[1])) {
                    continue;
                }
            } else if (
                keyword &&
                !squash(metadata.name).includes(keyword)
            ) {
                continue;
            }
        }

        // =================================================
        // TYPE
        // =================================================

        const selectedTypes =
            normalizeArray(filters.type);

        if (selectedTypes.length > 0) {

            const matches =
                selectedTypes.every(
                    (type) =>
                        metadata.types?.includes(type)
                );

            if (!matches) {
                continue;
            }
        }


        // =================================================
        // GENERATION (single value or array — multi-select)
        // =================================================

        const requiredGenerations =
            normalizeArray(filters.generation)
                .map(Number)
                .filter(
                    (n) => !Number.isNaN(n)
                );

        if (requiredGenerations.length > 0) {

            const pokemonGeneration =
                Number(metadata.generation);

            if (
                !requiredGenerations.includes(
                    pokemonGeneration
                )
            ) {
                continue;
            }
        }


        // =================================================
        // LEGENDARY
        // =================================================

        const legendaryFilter =
            normalizeBoolean(
                filters.legendary
            );

        if (legendaryFilter !== null) {

            if (
                Boolean(metadata.legendary) !==
                legendaryFilter
            ) {
                continue;
            }
        }


        // =================================================
        // MYTHICAL
        // =================================================

        const mythicalFilter =
            normalizeBoolean(
                filters.mythical
            );

        if (mythicalFilter !== null) {

            if (
                Boolean(metadata.mythical) !==
                mythicalFilter
            ) {
                continue;
            }
        }

        // =================================================
        // PARADOX (by National Dex id — metadata cached in
        // MongoDB may predate the paradox flag)
        // =================================================

        const paradoxFilter =
            normalizeBoolean(
                filters.paradox
            );

        if (paradoxFilter !== null) {

            if (
                isParadox(metadata.id) !==
                paradoxFilter
            ) {
                continue;
            }
        }

        // =================================================
        // REGIONAL FORM
        // filters.regional: null = any Pokémon,
        // "any"/true = regional forms only,
        // "alola"|"galar"|"hisui"|"paldea" = that region,
        // false = exclude regional forms.
        // =================================================

        if (
            filters.regional !== null &&
            filters.regional !== undefined &&
            filters.regional !== ""
        ) {
            const region = regionalRegion(metadata.name);
            const wanted = filters.regional;

            const matches =
                wanted === true || wanted === "true" || wanted === "any"
                    ? region !== null
                    : wanted === false || wanted === "false"
                      ? region === null
                      : region === String(wanted).toLowerCase();

            if (!matches) {
                continue;
            }
        }

        // =================================================
        // EXCLUDED TYPES / GENERATIONS ("opponent said No")
        // =================================================

        const excludedTypes = normalizeArray(filters.excludeType);

        if (
            excludedTypes.length > 0 &&
            excludedTypes.some((type) =>
                metadata.types?.includes(type)
            )
        ) {
            continue;
        }

        const excludedGens = normalizeArray(
            filters.excludeGeneration
        ).map(Number);

        if (
            excludedGens.length > 0 &&
            excludedGens.includes(Number(metadata.generation))
        ) {
            continue;
        }

        // =================================================
        // BABY / ULTRA BEAST / GIGANTAMAX
        // =================================================

        const babyFilter = normalizeBoolean(filters.baby);

        if (babyFilter !== null && Boolean(metadata.baby) !== babyFilter) {
            continue;
        }

        const ultraBeastFilter = normalizeBoolean(filters.ultraBeast);

        if (
            ultraBeastFilter !== null &&
            isUltraBeast(metadata.id) !== ultraBeastFilter
        ) {
            continue;
        }

        const gigantamaxFilter = normalizeBoolean(filters.gigantamax);

        if (
            gigantamaxFilter !== null &&
            isGigantamax(metadata.name) !== gigantamaxFilter
        ) {
            continue;
        }

        // =================================================
        // MEGA
        // =================================================

        const megaFilter = normalizeBoolean(filters.mega);

        if (megaFilter !== null) {
            if (Boolean(metadata.mega) !== megaFilter) {
                continue;
            }
        }
        
        // =================================================
        // HAS EVOLUTION
        // =================================================

        const hasEvolutionFilter =
            normalizeBoolean(
                filters.hasEvolution
            );

        if (hasEvolutionFilter !== null) {

            if (
                Boolean(metadata.hasEvolution) !==
                hasEvolutionFilter
            ) {
                continue;
            }
        }


        // =================================================
        // EVOLUTION FORMS
        // =================================================

        if (
            filters.evolutionForms !== null &&
            filters.evolutionForms !== undefined
        ) {

            const requiredForms =
                Number(filters.evolutionForms);

            const pokemonForms =
                Number(metadata.evolutionForms);

            if (
                pokemonForms !==
                requiredForms
            ) {
                continue;
            }
        }


        // =================================================
        // EFFECTIVE
        // =================================================

        const effectiveTypes =
            normalizeArray(
                filters.effective
            );

        if (effectiveTypes.length > 0) {

            const matches =
                effectiveTypes.every(
                    (type) =>
                        metadata.effectiveness
                            ?.[
                                type
                            ]
                            ?.category ===
                        "effective"
                );

            if (!matches) {
                continue;
            }
        }


        // =================================================
        // NO EFFECT
        // =================================================

        const noEffectTypes =
            normalizeArray(
                filters.noEffect
            );

        if (noEffectTypes.length > 0) {

            const matches =
                noEffectTypes.every(
                    (type) =>
                        metadata.effectiveness
                            ?.[
                                type
                            ]
                            ?.category ===
                        "no_effect"
                );

            if (!matches) {
                continue;
            }
        }


        // =================================================
        // NOT EFFECTIVE
        // =================================================

        const notEffectTypes =
            normalizeArray(
                filters.notEffect
            );

        if (notEffectTypes.length > 0) {

            const matches =
                notEffectTypes.every(
                    (type) =>
                        metadata.effectiveness
                            ?.[
                                type
                            ]
                            ?.category ===
                        "not_effective"
                );

            if (!matches) {
                continue;
            }
        }


        // =================================================
        // SUPER EFFECTIVE
        // =================================================

        const superEffectTypes =
            normalizeArray(
                filters.superEffect
            );

        if (superEffectTypes.length > 0) {

            const matches =
                superEffectTypes.every(
                    (type) =>
                        metadata.effectiveness
                            ?.[
                                type
                            ]
                            ?.category ===
                        "super_effective"
                );

            if (!matches) {
                continue;
            }
        }


        // =================================================
        // EFFECTIVENESS NEGATION
        // "Opponent said No" — exclude Pokémon whose effectiveness
        // category for that type IS the named one.
        // e.g. excludeSuperEffect: ["fire"] keeps only Pokémon that
        // fire does NOT hit super-effectively.
        // =================================================

        const effectivenessExclusions = [
            ["excludeEffective", "effective"],
            ["excludeNoEffect", "no_effect"],
            ["excludeNotEffect", "not_effective"],
            ["excludeSuperEffect", "super_effective"],
        ];

        let excludedByEffectiveness = false;

        for (const [filterKey, category] of effectivenessExclusions) {
            const excludedTypes = normalizeArray(filters[filterKey]);

            if (
                excludedTypes.some(
                    (type) =>
                        metadata.effectiveness?.[type]?.category ===
                        category
                )
            ) {
                excludedByEffectiveness = true;
                break;
            }
        }

        if (excludedByEffectiveness) {
            continue;
        }


        // =================================================
        // MATCH
        // =================================================

        result.push({ ...metadata, paradox: isParadox(metadata.id), regional: regionalRegion(metadata.name), ultraBeast: isUltraBeast(metadata.id), gigantamax: isGigantamax(metadata.name) });
    }


    // =====================================================
    // DEBUG
    // =====================================================

    console.log(
        `✅ Filter result: ${result.length}/${pokemonList.length}`
    );


    if (result.length > 0) {

        console.log(
            "🟢 First results:",
            result.slice(0, 5).map(
                (pokemon) => ({
                    id: pokemon.id,
                    name: pokemon.name,
                    types: pokemon.types,
                    generation: pokemon.generation
                })
            )
        );

    }

    result.sort((a, b) => a.id - b.id);
    
    return result;
}


// =========================================================
// EXPORT
// =========================================================

module.exports = {
    filterPokemon
};