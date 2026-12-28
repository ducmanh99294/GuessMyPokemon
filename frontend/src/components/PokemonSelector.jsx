import { useEffect, useMemo, useState } from "react";
import socket from "../socket/socket";
import { filterPokemon } from "../services/pokemonApi";
import FilterPanel from "./FilterPanel";
import "../css/PokemonSelector.css";

const DEFAULT_FILTERS = {
    name: "",
    type: [],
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

function PokemonSelector({ room, onGameStarted }) {
    const [pokemon, setPokemon] = useState([]);
    const [selectedPokemon, setSelectedPokemon] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selecting, setSelecting] = useState(false);
    const [error, setError] = useState("");

    // Filter is only local to the Pokémon picker screen
    const [filters, setFilters] = useState(DEFAULT_FILTERS);

    useEffect(() => {
        async function loadPokemon() {
            try {
                setLoading(true);

                const result = await filterPokemon();

                setPokemon(result.data || []);
            } catch (error) {
                setError(error.message);
            } finally {
                setLoading(false);
            }
        }

        loadPokemon();
    }, []);

    useEffect(() => {
        const handlePlayerSelected = ({ playerId }) => {
            console.log("Player selected Pokemon:", playerId);
        };

        const handleGameStarted = (gameState) => {
            onGameStarted(gameState);
        };

        socket.on("player_pokemon_selected", handlePlayerSelected);
        socket.on("game_started", handleGameStarted);

        return () => {
            socket.off("player_pokemon_selected", handlePlayerSelected);
            socket.off("game_started", handleGameStarted);
        };
    }, [onGameStarted]);

    /*
     * ==========================================
     * FILTER
     * ==========================================
     */

    function updateFilter(key, value) {
        setFilters((prev) => ({
            ...prev,
            [key]: value
        }));
    }

    function updateMultipleFilters(updates) {
        setFilters((prev) => ({
            ...prev,
            ...updates
        }));
    }

    function removeFilter(key) {
        setFilters((prev) => {
            const currentValue = prev[key];

            return {
                ...prev,
                [key]: Array.isArray(currentValue) ? [] : null
            };
        });
    }

    /*
     * Get a Pokémon's types
     * Supports both:
     * ["fire", "flying"]
     *
     * or:
     * [{ name: "fire" }, { name: "flying" }]
     */
    function getPokemonTypes(item) {
        if (!Array.isArray(item.types)) {
            return [];
        }

        return item.types
            .map((type) => {
                if (typeof type === "string") {
                    return type.toLowerCase();
                }

                return type?.name?.toLowerCase();
            })
            .filter(Boolean);
    }

    function matchesBooleanFilter(value, filterValue) {
        if (filterValue === null || filterValue === undefined) {
            return true;
        }

        if (typeof value === "string") {
            return value.toLowerCase() === String(filterValue).toLowerCase();
        }

        return Boolean(value) === Boolean(filterValue);
    }

    const filteredPokemon = useMemo(() => {
        return pokemon.filter((item) => {
            /*
             * ============================
             * NAME
             * ============================
             */
            if (filters.name?.trim()) {
                const squash = (text) =>
                    String(text).toLowerCase().replace(/[^a-z0-9]/g, "");
                const searchName = squash(filters.name);
                const dexMatch = filters.name.trim().match(/^#?(\d+)$/);

                if (dexMatch) {
                    if (Number(item.id) !== Number(dexMatch[1])) {
                        return false;
                    }
                } else if (
                    searchName &&
                    !squash(item.name || "").includes(searchName)
                ) {
                    return false;
                }
            }

            // Excluded types / generations ("opponent said No")
            if (
                Array.isArray(filters.excludeType) &&
                filters.excludeType.length > 0 &&
                filters.excludeType.some((type) =>
                    getPokemonTypes(item).includes(
                        String(type).toLowerCase()
                    )
                )
            ) {
                return false;
            }

            if (
                Array.isArray(filters.excludeGeneration) &&
                filters.excludeGeneration
                    .map(Number)
                    .includes(Number(item.generation))
            ) {
                return false;
            }

            // Baby / Ultra Beast / Gigantamax (Yes or No)
            for (const key of ["baby", "ultraBeast", "gigantamax"]) {
                if (filters[key] === null || filters[key] === undefined) {
                    continue;
                }
                // Fall back to id/name for payloads without the flag
                const itemValue =
                    item[key] ??
                    (key === "ultraBeast"
                        ? [793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806].includes(
                              Number(item.id)
                          )
                        : key === "gigantamax"
                          ? String(item.name || "").includes("-gmax")
                          : item[key]);
                if (!matchesBooleanFilter(itemValue, filters[key])) {
                    return false;
                }
            }

            /*
             * ============================
             * REGIONAL FORM
             * item.regional: "alola"|"galar"|"hisui"|"paldea"|null
             * (falls back to the name suffix for older payloads)
             * ============================
             */
            if (
                filters.regional !== null &&
                filters.regional !== undefined &&
                filters.regional !== ""
            ) {
                const slug = String(item.name || "").toLowerCase();
                const region =
                    item.regional ??
                    (slug.includes("-alola")
                        ? "alola"
                        : slug.includes("-galar")
                          ? "galar"
                          : slug.includes("-hisui")
                            ? "hisui"
                            : slug.includes("-paldea")
                              ? "paldea"
                              : null);

                const matches =
                    filters.regional === "any"
                        ? region !== null
                        : filters.regional === false
                          ? region === null
                          : region === filters.regional;

                if (!matches) {
                    return false;
                }
            }

            /*
             * ============================
             * TYPE
             * ============================
             */
            if (
                Array.isArray(filters.type) &&
                filters.type.length > 0
            ) {
                const pokemonTypes = getPokemonTypes(item);

                const selectedTypes = filters.type.map((type) =>
                    String(type).toLowerCase()
                );

                const hasMatchingType = selectedTypes.some((type) =>
                    pokemonTypes.includes(type)
                );

                if (!hasMatchingType) {
                    return false;
                }
            }

            /*
             * ============================
             * GENERATION (multi-select)
             * ============================
             */
            const selectedGens = Array.isArray(
                filters.generation
            )
                ? filters.generation
                : filters.generation === null ||
                  filters.generation === undefined
                  ? []
                  : [filters.generation];

            if (selectedGens.length > 0) {
                const wanted = selectedGens.map((g) =>
                    String(g)
                );

                if (
                    !wanted.includes(
                        String(item.generation)
                    )
                ) {
                    return false;
                }
            }

            /*
             * ============================
             * LEGENDARY
             * ============================
             */
            if (
                filters.legendary !== null &&
                filters.legendary !== undefined
            ) {
                if (
                    !matchesBooleanFilter(
                        item.legendary,
                        filters.legendary
                    )
                ) {
                    return false;
                }
            }

            /*
             * ============================
             * MYTHICAL
             * ============================
             */
            if (
                filters.mythical !== null &&
                filters.mythical !== undefined
            ) {
                if (
                    !matchesBooleanFilter(
                        item.mythical,
                        filters.mythical
                    )
                ) {
                    return false;
                }
            }

            /*
             * ============================
             * PARADOX
             * ============================
             */
            if (
                filters.paradox !== null &&
                filters.paradox !== undefined
            ) {
                if (
                    !matchesBooleanFilter(
                        item.paradox,
                        filters.paradox
                    )
                ) {
                    return false;
                }
            }

            /*
             * ============================
             * MEGA
             * ============================
             */
            if (
                filters.mega !== null &&
                filters.mega !== undefined
            ) {
                if (
                    !matchesBooleanFilter(
                        item.mega,
                        filters.mega
                    )
                ) {
                    return false;
                }
            }

            /*
             * ============================
             * HAS EVOLUTION
             * ============================
             */
            if (
                filters.hasEvolution !== null &&
                filters.hasEvolution !== undefined
            ) {
                if (
                    !matchesBooleanFilter(
                        item.hasEvolution,
                        filters.hasEvolution
                    )
                ) {
                    return false;
                }
            }

            /*
             * ============================
             * EVOLUTION FORMS
             * ============================
             */
            if (
                filters.evolutionForms !== null &&
                filters.evolutionForms !== undefined
            ) {
                if (
                    String(item.evolutionForms) !==
                    String(filters.evolutionForms)
                ) {
                    return false;
                }
            }

            /*
             * ============================
             * TYPE EFFECTIVENESS (+ negation)
             * include: category must match
             * exclude ("opponent said No"): category must NOT match
             * ============================
             */
            const effectivenessChecks = [
                ["effective", "excludeEffective", "effective"],
                ["noEffect", "excludeNoEffect", "no_effect"],
                ["notEffect", "excludeNotEffect", "not_effective"],
                ["superEffect", "excludeSuperEffect", "super_effective"],
            ];

            for (const [includeKey, excludeKey, category] of effectivenessChecks) {
                const included = filters[includeKey] || [];
                const excluded = filters[excludeKey] || [];

                if (
                    included.length > 0 &&
                    !included.every(
                        (type) =>
                            item.effectiveness?.[type]?.category ===
                            category
                    )
                ) {
                    return false;
                }

                if (
                    excluded.some(
                        (type) =>
                            item.effectiveness?.[type]?.category ===
                            category
                    )
                ) {
                    return false;
                }
            }

            return true;
        });
    }, [pokemon, filters]);

    /*
     * ==========================================
     * SELECT POKEMON
     * ==========================================
     */

    function selectPokemon(pokemon) {
        if (selecting) {
            return;
        }

        setSelectedPokemon(pokemon);
    }

    /*
     * ==========================================
     * CONFIRM
     * ==========================================
     */

    function confirmSelection() {
        if (!selectedPokemon) {
            setError("Please select a Pokémon");
            return;
        }

        setSelecting(true);
        setError("");

        socket.emit(
            "select_pokemon",
            {
                roomId: room.roomId,
                pokemonId: selectedPokemon.id
            },
            (response) => {
                if (!response?.success) {
                    setError(
                        response?.message ||
                        "Could not pick Pokémon"
                    );

                    setSelecting(false);
                    return;
                }

                console.log("Pokemon selection confirmed");
            }
        );
    }

    /*
     * ==========================================
     * LOADING
     * ==========================================
     */

    if (loading) {
        return (
            <div className="selector-page">
                <p className="selector-loading">
                    Loading Pokémon list...
                </p>
            </div>
        );
    }

    /*
     * ==========================================
     * RENDER
     * ==========================================
     */

    return (
        <div className="selector-page">
            <div className="selector-container">

                {/* HEADER */}
                <header className="selector-header">
                    <h1>Pick Your Pokémon</h1>

                    <p>
                        Pick a secret Pokémon. Other players
                        won't see your pick.
                    </p>
                </header>

                {/* SELECTED POKEMON */}
                {selectedPokemon && (
                    <section className="selected-bar">
                        {selectedPokemon.sprite && (
                            <img
                                src={selectedPokemon.sprite}
                                alt={selectedPokemon.name}
                            />
                        )}

                        <div className="info">
                            <div className="label">
                                Your Pokémon
                            </div>

                            <div className="name">
                                {selectedPokemon.name}
                            </div>
                        </div>

                        <button
                            className="confirm-btn"
                            onClick={confirmSelection}
                            disabled={selecting}
                        >
                            {selecting
                                ? "Waiting..."
                                : "Confirm"}
                        </button>
                    </section>
                )}

                {/* MAIN CONTENT */}
                <div className="selector-content">

                    {/* LEFT - PLAYERS */}
                    <aside className="selector-side">
                        <div className="selector-panel-title">
                            Players
                        </div>
                {/* PLAYERS */}
                        <section className="selector-players">
                    {room.players.map((player) => (
                        <div
                            key={player.id}
                            className={`selector-player-chip ${
                                player.hasSelectedPokemon
                                    ? "ready"
                                    : "waiting"
                            }`}
                        >
                            <span className="avatar">
                                {player.name
                                    ?.charAt(0)
                                    .toUpperCase()}
                            </span>

                            <span className="name">
                                {player.name}
                            </span>

                            <span className="state">
                                {player.hasSelectedPokemon
                                    ? "✓ Ready"
                                    : "Picking..."}
                            </span>
                        </div>
                    ))}
                </section>

                    </aside>

                    {/* POKEMON LIST */}
                    <main className="selector-pokemon">
                        <div className="pokemon-list-header">
                            <h2>Pokémon</h2>

                            <span>
                                {filteredPokemon.length} Pokémon
                            </span>

                            <button
                                type="button"
                                className="random-pokemon-btn"
                                disabled={selecting || filteredPokemon.length === 0}
                                onClick={() => {
                                    const pool = filteredPokemon;
                                    const pick = pool[Math.floor(Math.random() * pool.length)];
                                    if (pick) selectPokemon(pick);
                                }}
                            >
                                Random
                            </button>
                        </div>

                        {filteredPokemon.length === 0 ? (
                            <div className="no-pokemon">
                                <p>
                                    No matching Pokémon found.
                                </p>
                            </div>
                        ) : (
                            <div className="pokemon-selector-grid">
                                {filteredPokemon.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() =>
                                            selectPokemon(item)
                                        }
                                        disabled={selecting}
                                        className={
                                            selectedPokemon?.id ===
                                            item.id
                                                ? "selected"
                                                : ""
                                        }
                                    >
                                        {item.sprite && (
                                            <img
                                                src={item.sprite}
                                                alt={item.name}
                                                width="80"
                                            />
                                        )}

                                        <span>
                                            {item.name}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </main>

                    {/* RIGHT - FILTER */}
                    {/* FILTER */}
                    <aside className="selector-filter">
                        <FilterPanel
                            filters={filters}
                            updateFilter={updateFilter}
                            updateMultipleFilters={updateMultipleFilters}
                            removeFilter={removeFilter}
                        />
                    </aside>

                </div>

                {/* ERROR */}
                {error && (
                    <p className="selector-error">
                        Error: {error}
                    </p>
                )}
            </div>
        </div>
    );
}

export default PokemonSelector;