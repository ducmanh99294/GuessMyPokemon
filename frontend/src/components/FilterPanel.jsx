import { useState } from "react";
import socket from "../socket/socket";
import '../css/FilterPanel.css'
const TYPES = [
    "normal",
    "fire",
    "water",
    "electric",
    "grass",
    "ice",
    "fighting",
    "poison",
    "ground",
    "flying",
    "psychic",
    "bug",
    "rock",
    "ghost",
    "dragon",
    "dark",
    "steel",
    "fairy"
];

// Màu từng hệ (đồng bộ với CSS .active)
const TYPE_COLOR = {
    normal: "#A8A77A", fire: "#EE8130", water: "#6390F0",
    electric: "#E8B800", grass: "#6FAE4E", ice: "#7FC8C8",
    fighting: "#C22E28", poison: "#A33EA1", ground: "#D1A94F",
    flying: "#8E7CF0", psychic: "#F95587", bug: "#93A51A",
    rock: "#A1913B", ghost: "#735797", dragon: "#6F35FC",
    dark: "#5A4A3A", steel: "#9AA0B5", fairy: "#D685AD",
};

// Luôn trả về mảng (tương thích dữ liệu cũ đang lưu số đơn)
function asArray(value) {
    if (Array.isArray(value)) return value;
    if (value === null || value === undefined || value === "") return [];
    return [value];
}

const DEFAULT_FILTERS = {
    type: [],
    name: "",
    generation: [],
    legendary: null,
    mythical: null,
    paradox: null,
    regional: null,
    baby: null,
    ultraBeast: null,
    gigantamax: null,
    excludeType: [],
    excludeGeneration: [],
    mega: null,
    hasEvolution: null,
    evolutionForms: null,
    effective: [],
    noEffect: [],
    notEffect: [],
    superEffect: [],
    excludeEffective: [],
    excludeNoEffect: [],
    excludeNotEffect: [],
    excludeSuperEffect: []
};

// Negation ("opponent said No") for each effectiveness category:
// excludeSuperEffect: ["fire"] = fire does NOT hit it super-effectively.
const EXCLUDE_KEY = {
    effective: "excludeEffective",
    noEffect: "excludeNoEffect",
    notEffect: "excludeNotEffect",
    superEffect: "excludeSuperEffect"
};

function FilterPanel({
    filters = DEFAULT_FILTERS,
    updateFilter,
    updateMultipleFilters,
    removeFilter
}) {
    const [openEffect, setOpenEffect] = useState(null);

    /*
    =========================================================
    UPDATE FILTER
    =========================================================
    */

    function handleUpdateFilter(key, value) {
        // Update the UI immediately via GameRoom
        updateFilter(key, value);
    }

    /*
    =========================================================
    REMOVE FILTER
    =========================================================
    */

    function handleRemoveFilter(key) {
        const updatedFilters = {
            ...filters
        };

        if (Array.isArray(updatedFilters[key])) {
            updatedFilters[key] = [];
        } else {
            updatedFilters[key] = null;
        }

        updateFilter(key, updatedFilters[key]);
    }

    /*
    =========================================================
    CLEAR ALL FILTERS
    =========================================================
    */

    function clearFilters() {
        Object.keys(DEFAULT_FILTERS).forEach((key) => {
            updateFilter(
                key,
                Array.isArray(DEFAULT_FILTERS[key])
                    ? []
                    : null
            );
        });

        setOpenEffect(null);
    }

    /*
    =========================================================
    EFFECTIVENESS
    =========================================================
    */

    // Apply several filter keys at once (include/exclude are mutually
    // exclusive, so toggling one may also clear the other).
    function applyFilterUpdates(updates) {
        if (updateMultipleFilters) {
            updateMultipleFilters(updates);
            return;
        }
        Object.entries(updates).forEach(([key, value]) =>
            handleUpdateFilter(key, value)
        );
    }

    function toggleEffectiveness(effect, type) {
        const current = filters[effect] || [];
        const excludeKey = EXCLUDE_KEY[effect];
        const excluded = filters[excludeKey] || [];

        const exists = current.includes(type);

        applyFilterUpdates({
            [effect]: exists
                ? current.filter((item) => item !== type)
                : [...current, type],
            // Including a type clears its negation
            [excludeKey]: excluded.filter((item) => item !== type)
        });
    }

    // Negation: opponent answered "No" to this effectiveness question
    function toggleEffectivenessExclude(effect, type) {
        const excludeKey = EXCLUDE_KEY[effect];
        const excluded = filters[excludeKey] || [];
        const current = filters[effect] || [];

        const exists = excluded.includes(type);

        applyFilterUpdates({
            [excludeKey]: exists
                ? excluded.filter((item) => item !== type)
                : [...excluded, type],
            // Excluding a type clears its inclusion
            [effect]: current.filter((item) => item !== type)
        });
    }

    return (
        <div className="filter-panel">

            <h2>Clues</h2>
{/* =================================================
    SEARCH BY NAME
================================================= */}

<section className="name-search-section">

    <h3>Search Pokémon</h3>

    <div className="name-search-wrapper">

        <input
            type="text"
            value={filters.name || ""}
            placeholder="Search by Pokémon name..."
            onChange={(e) =>
                handleUpdateFilter(
                    "name",
                    e.target.value
                )
            }
        />

        {filters.name && (
            <button
                type="button"
                className="clear-search"
                onClick={() =>
                    handleRemoveFilter("name")
                }
            >
                ×
            </button>
        )}

    </div>

</section>

            {/* =================================================
                TYPE
            ================================================= */}

            <section>
                <h3>Type</h3>
                <p className="filter-hint">
                    Click: Yes → No (✕) → off
                </p>

                <div className="type-grid">

                    {TYPES.map((type) => {

                        const selectedTypes =
                            filters.type || [];
                        const excludedTypes =
                            filters.excludeType || [];

                        const isSelected =
                            selectedTypes.includes(type);
                        const isExcluded =
                            excludedTypes.includes(type);

                        return (
                            <button
                                key={type}
                                type="button"
                                data-type={type}
                                className={
                                    isSelected
                                        ? "active"
                                        : isExcluded
                                          ? "excluded"
                                          : ""
                                }
                                title={
                                    isExcluded
                                        ? `Not ${type} type`
                                        : undefined
                                }
                                onClick={() => {
                                    // Cycle: off -> Yes -> No -> off
                                    if (!isSelected && !isExcluded) {
                                        handleUpdateFilter("type", [
                                            ...selectedTypes,
                                            type
                                        ]);
                                    } else if (isSelected) {
                                        applyFilterUpdates({
                                            type: selectedTypes.filter(
                                                (item) => item !== type
                                            ),
                                            excludeType: [
                                                ...excludedTypes,
                                                type
                                            ]
                                        });
                                    } else {
                                        handleUpdateFilter(
                                            "excludeType",
                                            excludedTypes.filter(
                                                (item) => item !== type
                                            )
                                        );
                                    }
                                }}
                            >
                                <span
                                    className="type-dot"
                                    style={{ background: TYPE_COLOR[type] }}
                                />
                                {isExcluded ? `✕ ${type}` : type}
                            </button>
                        );
                    })}

                </div>
            </section>


            {/* =================================================
                GENERATION
            ================================================= */}

            <section>
                <h3>Generation</h3>
                <p className="filter-hint">
                    Click: Yes → No (✕) → off
                </p>

                <div className="generation-grid">

                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(
                        (generation) => {

                            const selectedGens =
                                asArray(filters.generation).map(Number);

                            const selected =
                                selectedGens.includes(generation);
                            const excludedGens =
                                asArray(filters.excludeGeneration).map(Number);
                            const isExcluded =
                                excludedGens.includes(generation);

                            return (
                                <button
                                    key={generation}
                                    type="button"
                                    className={
                                        selected
                                            ? "active"
                                            : isExcluded
                                              ? "excluded"
                                              : ""
                                    }
                                    onClick={() => {
                                        // Cycle: off -> Yes -> No -> off
                                        if (!selected && !isExcluded) {
                                            handleUpdateFilter("generation", [
                                                ...selectedGens,
                                                generation
                                            ]);
                                        } else if (selected) {
                                            applyFilterUpdates({
                                                generation: selectedGens.filter(
                                                    (g) => g !== generation
                                                ),
                                                excludeGeneration: [
                                                    ...excludedGens,
                                                    generation
                                                ]
                                            });
                                        } else {
                                            handleUpdateFilter(
                                                "excludeGeneration",
                                                excludedGens.filter(
                                                    (g) => g !== generation
                                                )
                                            );
                                        }
                                    }}
                                >
                                    {isExcluded
                                        ? `✕ Gen ${generation}`
                                        : `Gen ${generation}`}
                                </button>
                            );

                        }
                    )}

                </div>
            </section>


            {/* =================================================
                SPECIAL (click cycles: Yes -> No -> off)
            ================================================= */}

            <section>
                <h3>Special</h3>
                <p className="filter-hint">
                    Click: Yes → No → off
                </p>
                <div className="Special-grid">
                    {[
                        ["legendary", "Legendary"],
                        ["mythical", "Mythical"],
                        ["paradox", "Paradox"],
                        ["ultraBeast", "Ultra Beast"],
                        ["baby", "Baby"],
                        ["mega", "Mega"],
                        ["gigantamax", "Gigantamax"]
                    ].map(([key, label]) => {
                        const value = filters[key];
                        const isYes = value === true || value === "true";
                        const isNo = value === false || value === "false";

                        return (
                            <button
                                key={key}
                                type="button"
                                className={
                                    isYes
                                        ? "active"
                                        : isNo
                                          ? "active-no"
                                          : ""
                                }
                                title={
                                    isNo ? `Not ${label}` : undefined
                                }
                                onClick={() => {
                                    if (!isYes && !isNo) {
                                        handleUpdateFilter(key, true);
                                    } else if (isYes) {
                                        handleUpdateFilter(key, false);
                                    } else {
                                        handleRemoveFilter(key);
                                    }
                                }}
                            >
                                {isNo ? `✕ ${label}` : label}
                            </button>
                        );
                    })}
                </div>
            </section>


            {/* =================================================
                REGIONAL FORM
            ================================================= */}

            <section>
                <h3>Regional Form</h3>
                <div className="regional-grid">
                    {[
                        ["any", "Any Regional"],
                        ["alola", "Alolan"],
                        ["galar", "Galarian"],
                        ["hisui", "Hisuian"],
                        ["paldea", "Paldean"],
                        [false, "✕ Not Regional"]
                    ].map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            className={
                                filters.regional === value
                                    ? value === false
                                        ? "active-no"
                                        : "active"
                                    : ""
                            }
                            onClick={() => {
                                if (filters.regional === value) {
                                    handleRemoveFilter("regional");
                                } else {
                                    handleUpdateFilter(
                                        "regional",
                                        value
                                    );
                                }
                            }}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </section>


            {/* =================================================
                EVOLUTION
            ================================================= */}

            <section>
                <h3>Evolution</h3>

                <div className="evo-group">
                    <span className="evo-label">Can evolve</span>
                    <div className="evo-segment">

                    <button
                        type="button"
                        className={
                            filters.hasEvolution === true ||
                            filters.hasEvolution === "true"
                                ? "active"
                                : ""
                        }
                        onClick={() => {

                            const active =
                                filters.hasEvolution === true ||
                                filters.hasEvolution === "true";

                            if (active) {
                                handleRemoveFilter(
                                    "hasEvolution"
                                );
                            } else {
                                handleUpdateFilter(
                                    "hasEvolution",
                                    true
                                );
                            }

                        }}
                    >
                        Has Evolution
                    </button>

                    <button
                        type="button"
                        className={
                            filters.hasEvolution === false ||
                            filters.hasEvolution === "false"
                                ? "active"
                                : ""
                        }
                        onClick={() => {

                            const active =
                                filters.hasEvolution === false ||
                                filters.hasEvolution === "false";

                            if (active) {
                                handleRemoveFilter(
                                    "hasEvolution"
                                );
                            } else {
                                handleUpdateFilter(
                                    "hasEvolution",
                                    false
                                );
                            }

                        }}
                    >
                        No Evolution
                    </button>

                    </div>
                </div>

                <div className="evo-group">
                    <span className="evo-label">Number of forms</span>
                    <div className="evolution-forms">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(
                        (forms) => {

                            const selected =
                                Number(
                                    filters.evolutionForms
                                ) === forms;

                            return (
                                <button
                                    key={forms}
                                    type="button"
                                    className={
                                        selected
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() => {

                                        if (selected) {
                                            handleRemoveFilter(
                                                "evolutionForms"
                                            );
                                        } else {
                                            handleUpdateFilter(
                                                "evolutionForms",
                                                forms
                                            );
                                        }

                                    }}
                                >
                                    {forms}
                                </button>
                            );

                        }
                    )}

                    </div>
                </div>

            </section>


            {/* =================================================
                TYPE EFFECTIVENESS
            ================================================= */}

            <section className="effectiveness-section">

                <h3>Type Effectiveness</h3>
                <p className="effectiveness-hint">
                    Tick = opponent said Yes · ✕ = opponent said No
                </p>

                <div className="effectiveness-grid-container">

                    <EffectivenessGrid
                        title="Normal"
                        icon=""
                        effect="effective"
                        filters={filters}
                        openEffect={openEffect}
                        setOpenEffect={setOpenEffect}
                        toggleEffectiveness={
                            toggleEffectiveness
                        }
                        toggleEffectivenessExclude={
                            toggleEffectivenessExclude
                        }
                    />

                    <EffectivenessGrid
                        title="No Effect"
                        icon=""
                        effect="noEffect"
                        filters={filters}
                        openEffect={openEffect}
                        setOpenEffect={setOpenEffect}
                        toggleEffectiveness={
                            toggleEffectiveness
                        }
                        toggleEffectivenessExclude={
                            toggleEffectivenessExclude
                        }
                    />

                    <EffectivenessGrid
                        title="Not Effect"
                        icon=""
                        effect="notEffect"
                        filters={filters}
                        openEffect={openEffect}
                        setOpenEffect={setOpenEffect}
                        toggleEffectiveness={
                            toggleEffectiveness
                        }
                        toggleEffectivenessExclude={
                            toggleEffectivenessExclude
                        }
                    />

                    <EffectivenessGrid
                        title="Super Effect"
                        icon=""
                        effect="superEffect"
                        filters={filters}
                        openEffect={openEffect}
                        setOpenEffect={setOpenEffect}
                        toggleEffectiveness={
                            toggleEffectiveness
                        }
                        toggleEffectivenessExclude={
                            toggleEffectivenessExclude
                        }
                    />

                </div>

            </section>


            {/* =================================================
                ACTIVE FILTERS
            ================================================= */}

            <section className="active-filters-section">

                <h3>Active Clues</h3>

                <div className="active-filters">

                    {/* NAME */}

                    {filters.name && (
                        <FilterChip
                            label={`Name: ${filters.name}`}
                            onRemove={() =>
                                handleRemoveFilter("name")
                            }
                        />
                    )}

                    {/* TYPE */}

                    {filters.type?.map((type) => (

                        <FilterChip
                            key={`type-${type}`}
                            label={`Type: ${type}`}
                            onRemove={() => {

                                const updated =
                                    filters.type.filter(
                                        (item) =>
                                            item !== type
                                    );

                                if (
                                    updated.length === 0
                                ) {
                                    handleRemoveFilter(
                                        "type"
                                    );
                                } else {
                                    handleUpdateFilter(
                                        "type",
                                        updated
                                    );
                                }

                            }}
                        />

                    ))}


                    {/* EXCLUDED TYPES */}

                    {(filters.excludeType || []).map((type) => (
                        <FilterChip
                            key={`not-type-${type}`}
                            label={`Not ${type} type`}
                            onRemove={() =>
                                handleUpdateFilter(
                                    "excludeType",
                                    filters.excludeType.filter(
                                        (item) => item !== type
                                    )
                                )
                            }
                        />
                    ))}


                    {/* GENERATION (multi-select) */}

                    {asArray(filters.generation).map((gen) => (

                        <FilterChip
                            key={`gen-${gen}`}
                            label={`Gen ${gen}`}
                            onRemove={() => {

                                const updated =
                                    asArray(filters.generation)
                                        .map(Number)
                                        .filter(
                                            (g) => g !== Number(gen)
                                        );

                                if (
                                    updated.length === 0
                                ) {
                                    handleRemoveFilter(
                                        "generation"
                                    );
                                } else {
                                    handleUpdateFilter(
                                        "generation",
                                        updated
                                    );
                                }

                            }}
                        />

                    ))}


                    {/* EXCLUDED GENERATIONS */}

                    {asArray(filters.excludeGeneration).map((gen) => (
                        <FilterChip
                            key={`not-gen-${gen}`}
                            label={`Not Gen ${gen}`}
                            onRemove={() =>
                                handleUpdateFilter(
                                    "excludeGeneration",
                                    asArray(filters.excludeGeneration)
                                        .map(Number)
                                        .filter(
                                            (g) => g !== Number(gen)
                                        )
                                )
                            }
                        />
                    ))}


                    {/* SPECIAL YES/NO (baby / ultra beast / gigantamax
                        + "No" answers for the rest) */}

                    {[
                        ["legendary", "Legendary"],
                        ["mythical", "Mythical"],
                        ["paradox", "Paradox"],
                        ["ultraBeast", "Ultra Beast"],
                        ["baby", "Baby"],
                        ["mega", "Mega"],
                        ["gigantamax", "Gigantamax"]
                    ].map(([key, label]) => {
                        const value = filters[key];
                        const isYes = value === true || value === "true";
                        const isNo = value === false || value === "false";
                        // Yes chips for legendary/mythical/paradox/mega
                        // already exist below; only add the rest here.
                        const hasOwnYesChip = [
                            "legendary",
                            "mythical",
                            "paradox",
                            "mega"
                        ].includes(key);

                        if (!isNo && !(isYes && !hasOwnYesChip)) {
                            return null;
                        }

                        return (
                            <FilterChip
                                key={`special-${key}`}
                                label={isNo ? `Not ${label}` : label}
                                onRemove={() => handleRemoveFilter(key)}
                            />
                        );
                    })}


                    {/* LEGENDARY */}

                    {(filters.legendary === true ||
                        filters.legendary === "true") && (

                        <FilterChip
                            label="Legendary"
                            onRemove={() =>
                                handleRemoveFilter(
                                    "legendary"
                                )
                            }
                        />

                    )}


                    {/* MYTHICAL */}

                    {(filters.mythical === true ||
                        filters.mythical === "true") && (

                        <FilterChip
                            label="Mythical"
                            onRemove={() =>
                                handleRemoveFilter(
                                    "mythical"
                                )
                            }
                        />

                    )}

                    {/* PARADOX */}

                    {(filters.paradox === true ||
                        filters.paradox === "true") && (

                        <FilterChip
                            label="Paradox"
                            onRemove={() =>
                                handleRemoveFilter(
                                    "paradox"
                                )
                            }
                        />

                    )}

                    {/* MEGA */}
                    {(filters.mega === true || filters.mega === "true") && (
                        <FilterChip
                            label="Mega"
                            onRemove={() => handleRemoveFilter("mega")}
                        />
                    )}


                    {/* REGIONAL FORM */}
                    {filters.regional !== null &&
                        filters.regional !== undefined &&
                        filters.regional !== "" && (
                        <FilterChip
                            label={
                                {
                                    any: "Regional Form",
                                    alola: "Alolan Form",
                                    galar: "Galarian Form",
                                    hisui: "Hisuian Form",
                                    paldea: "Paldean Form",
                                    false: "Not Regional"
                                }[filters.regional] ||
                                `Regional: ${filters.regional}`
                            }
                            onRemove={() => handleRemoveFilter("regional")}
                        />
                    )}


                    {/* HAS EVOLUTION */}

                    {(filters.hasEvolution === true ||
                        filters.hasEvolution === "true") && (

                        <FilterChip
                            label="Has Evolution"
                            onRemove={() =>
                                handleRemoveFilter(
                                    "hasEvolution"
                                )
                            }
                        />

                    )}


                    {/* NO EVOLUTION */}

                    {(filters.hasEvolution === false ||
                        filters.hasEvolution === "false") && (

                        <FilterChip
                            label="No Evolution"
                            onRemove={() =>
                                handleRemoveFilter(
                                    "hasEvolution"
                                )
                            }
                        />

                    )}


                    {/* EVOLUTION FORMS */}

                    {filters.evolutionForms !== null &&
                        filters.evolutionForms !== undefined && (

                        <FilterChip
                            label={`${filters.evolutionForms} forms`}
                            onRemove={() =>
                                handleRemoveFilter(
                                    "evolutionForms"
                                )
                            }
                        />

                    )}


                    {/* EFFECTIVENESS */}

                    {[
                        {
                            key: "effective",
                            label: "Effect"
                        },
                        {
                            key: "noEffect",
                            label: "No Effect"
                        },
                        {
                            key: "notEffect",
                            label: "Not Effect"
                        },
                        {
                            key: "superEffect",
                            label: "Super Effect"
                        }
                    ].map(({ key, label }) => {

                        const selected =
                            filters[key] || [];
                        const excluded =
                            filters[EXCLUDE_KEY[key]] || [];

                        return [
                            ...selected.map(
                                (type) => (

                                    <FilterChip
                                        key={`${key}-${type}`}
                                        label={`${label}: ${type}`}
                                        onRemove={() =>
                                            toggleEffectiveness(
                                                key,
                                                type
                                            )
                                        }
                                    />

                                )
                            ),
                            ...excluded.map(
                                (type) => (

                                    <FilterChip
                                        key={`not-${key}-${type}`}
                                        label={`Not ${label}: ${type}`}
                                        onRemove={() =>
                                            toggleEffectivenessExclude(
                                                key,
                                                type
                                            )
                                        }
                                    />

                                )
                            )
                        ];

                    })}

                </div>

            </section>


            {/* =================================================
                CLEAR
            ================================================= */}

            <button
                type="button"
                onClick={clearFilters}
                className="clear-filters-button"
            >
                Clear Filters
            </button>

        </div>
    );
}


/* =========================================================
   EFFECTIVENESS GRID
========================================================= */

function EffectivenessGrid({
    title,
    effect,
    icon,
    filters,
    openEffect,
    setOpenEffect,
    toggleEffectiveness,
    toggleEffectivenessExclude
}) {
    const selected =
        filters[effect] || [];
    const excluded =
        filters[EXCLUDE_KEY[effect]] || [];

    const isOpen =
        openEffect === effect;

    return (
        <div className="effectiveness-grid">

            <button
                type="button"
                className={`effectiveness-header ${
                    selected.length + excluded.length > 0
                        ? "has-selection"
                        : ""
                }`}
                onClick={() => {

                    setOpenEffect(
                        isOpen
                            ? null
                            : effect
                    );

                }}
            >

                <span>
                    {icon} {title}
                </span>

                {selected.length + excluded.length > 0 && (

                    <span className="selected-count">
                        {selected.length + excluded.length}
                    </span>

                )}

            </button>


            {isOpen && (

                <div className="type-checkbox-list">

                    {TYPES.map((type) => {

                        const checked =
                            selected.includes(type);
                        const isExcluded =
                            excluded.includes(type);

                        return (

                            <div
                                key={type}
                                className={`type-checkbox-row ${
                                    isExcluded ? "excluded" : ""
                                }`}
                            >

                                <label
                                    className="type-checkbox"
                                    data-type={type}

                                >

                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                            toggleEffectiveness(
                                                effect,
                                                type
                                            )
                                        }
                                    />

                                    <span>
                                        {type}
                                    </span>

                                </label>

                                <button
                                    type="button"
                                    className={`exclude-btn ${
                                        isExcluded ? "active" : ""
                                    }`}
                                    title={`Opponent said No: not ${title.toLowerCase()} vs ${type}`}
                                    onClick={() =>
                                        toggleEffectivenessExclude(
                                            effect,
                                            type
                                        )
                                    }
                                >
                                    ✕
                                </button>

                            </div>

                        );

                    })}

                </div>

            )}

        </div>
    );
}


/* =========================================================
   FILTER CHIP
========================================================= */

function FilterChip({
    label,
    onRemove
}) {
    return (
        <button
            type="button"
            className="filter-chip"
            onClick={onRemove}
        >
            {label} ×
        </button>
    );
}


export default FilterPanel;