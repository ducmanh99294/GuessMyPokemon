const roomManager = require("./roomManager");
const pokemonMetadataCache = require("../cache/pokemonMetadataCache");
const pokemonFilterService =
    require("../services/pokemonFilterService");
const WRONG_GUESS_COOLDOWN_MS = 20000; // 20s lockout after a wrong guess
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
    hasEvolution: null,
    mega: null,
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

const VALID_FILTER_KEYS = Object.keys(DEFAULT_FILTERS);
const MAX_WRONG_GUESSES = 5;
class GameManager {

    calculateScore(cluesUsed, elapsedSeconds) {
        const baseScore = 100;

        const cluePenalty =
            Math.min(cluesUsed * 5, 50);

        const timeBonus =
            Math.max(
                0,
                50 - Math.floor(elapsedSeconds / 10)
            );

        return Math.max(
            10,
            baseScore - cluePenalty + timeBonus
        );
    }

    startGame(roomId) {
        const room =
            roomManager.getRoom(roomId);

        if (!room) {
            throw new Error("Room not found");
        }

        if (room.status !== "waiting") {
            throw new Error(
                "Game has already started"
            );
        }

        if (room.players.length < 1) {
            throw new Error(
                "Not enough players"
            );
        }

        room.status = "choosing";

        return room;
    }

    selectPokemon(
        roomId,
        playerId,
        pokemonId
    ) {

        const room =
            roomManager.getRoom(roomId);

        if (!room) {
            throw new Error(
                "Room not found"
            );
        }

        if (room.status !== "choosing") {
            throw new Error(
                "Pokemon selection is not available"
            );
        }

        const player =
            roomManager.getPlayer(
                roomId,
                playerId
            );

        if (!player) {
            throw new Error(
                "Player not found"
            );
        }

        if (player.game.targetPokemon) {
            throw new Error(
                "Pokemon already selected"
            );
        }

        const pokemon =
            this.findPokemon(pokemonId);

        if (!pokemon) {
            throw new Error(
                "Pokemon not found"
            );
        }

        player.game.targetPokemon =
            pokemon;

        return {
            room,
            player
        };
    }

    findPokemon(pokemonId) {

        const pokemonList =
            pokemonMetadataCache.getAll();

        if (
            !pokemonList ||
            pokemonList.length === 0
        ) {
            return null;
        }

        const normalizedId =
            String(pokemonId)
                .trim()
                .toLowerCase();

        return pokemonList.find(
            pokemon =>
                String(pokemon.id)
                    .toLowerCase() === normalizedId ||

                String(pokemon.name)
                    .toLowerCase() === normalizedId
        ) || null;
    }

    allPlayersSelected(room) {

        return room.players.every(
            player =>
                player.game.targetPokemon !== null
        );
    }

    initializeGame(room) {

        const pokemonList =
            pokemonMetadataCache.getAll();

        for (const player of room.players) {

            player.game.candidates = [
                ...pokemonList
            ];

            player.game.filters = {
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
                hasEvolution: null,
                mega: null,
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

            player.game.cluesUsed = 0;
            player.game.guesses = 0;
            player.game.startTime = Date.now();
            player.game.finished = false;
            player.game.revealed = false;
            player.game.totalWrongGuesses = 0;
            player.game.wrongGuessCooldownUntil = null;
            player.game.wrongGuessesByTarget= {};
        }

        // Legacy room-wide list: wrong guesses are tracked per
        // player + target (wrongGuessesByTarget), never shared.
        room.wrongGuesses = [];

        // Each player guesses the next player's Pokémon.
        const players = room.players;

        for (let i = 0; i < players.length; i++) {
            const currentPlayer = players[i];

            const nextPlayer =
                players[(i + 1) % players.length];

            currentPlayer.game.targetPlayerId =
                nextPlayer.id;
        }

        room.status = "playing";

        return room;
    }

    getPublicRoomState(room) {

        return {
            roomId: room.roomId,
            mode: room.mode,
            status: room.status,
            hostId: room.hostId,

            players: room.players.map(
                player => ({
                    id: player.id,
                    name: player.name,
                    score: player.score,

                    connected:
                        player.connected,
                    // Only tells whether a pick was made
                    hasSelectedPokemon:
                        !!player.game.targetPokemon,

                    finished:
                        player.game.revealed
                })
            ),

            createdAt: room.createdAt
        };
    }

    getPrivateGameState(room, playerId) {
        const player = roomManager.getPlayer(room.roomId, playerId);
        if (!player) return null;

        return {
            roomId: room.roomId,
            mode: room.mode,
            status: room.status,

            players: room.players.map(
                otherPlayer => ({
                    id: otherPlayer.id,
                    name: otherPlayer.name,
                    score: otherPlayer.score,
                    revealedPokemon: otherPlayer.game.revealed
                        ? otherPlayer.game.targetPokemon
                        : null,
                    revealed:
                        otherPlayer.game.revealed === true,
                    finished:
                        otherPlayer.game.revealed === true ||
                        otherPlayer.game.finished === true
                })
            ),

            myRevealed: player.game.revealed === true,
            totalWrongGuesses: player.game.totalWrongGuesses || 0,
            maxWrongGuesses: MAX_WRONG_GUESSES,
            cooldownLeftSeconds: player.game.wrongGuessCooldownUntil
                ? Math.max(
                      0,
                      Math.ceil(
                          (player.game.wrongGuessCooldownUntil -
                              Date.now()) /
                              1000
                      )
                  )
                : 0,

            myPokemon: player.game.targetPokemon,
            hasSelectedPokemon:
                !!player.game.targetPokemon,

            targetPlayerId:
                player.game.targetPlayerId,

            candidates:
                player.game.candidates,

            filters:
                player.game.filters,

            cluesUsed:
                player.game.cluesUsed,

            guesses:
                player.game.guesses,
            // Only THIS player's wrong guesses against THEIR
            // target — another player's wrong guess says nothing
            // about this target and must not disable a Pokémon here.
            wrongGuesses:
                player.game.wrongGuessesByTarget?.[
                    player.game.targetPlayerId
                ] || [],
            finished:
                player.game.finished,
            
            
        };
    }

guessPokemon(roomId, playerId, pokemonId, targetPlayerId) {
    const room = roomManager.getRoom(roomId);
    if (!room) throw new Error("Room not found");
    if (room.status !== "playing") throw new Error("Game is not in progress");

    const player = roomManager.getPlayer(roomId, playerId);
    if (!player) throw new Error("Player not found");

    const resolvedTargetId = targetPlayerId || player.game.targetPlayerId;

    // A revealed player can no longer guess — whether they were
    // auto-revealed after 5 wrong guesses or guessed correctly
    // by an opponent.
    if (player.game.revealed) {
        throw new Error(
            "Your Pokemon has been revealed — you can no longer guess"
        );
    }

    // 20s delay after a WRONG guess (correct guesses have no delay)
    const now = Date.now();
    if (
        player.game.wrongGuessCooldownUntil &&
        now < player.game.wrongGuessCooldownUntil
    ) {
        throw new Error(
            `Please wait ${Math.ceil((player.game.wrongGuessCooldownUntil - now) / 1000)}s before guessing again`
        );
    }

    const targetPlayer = roomManager.getPlayer(roomId, resolvedTargetId);
    if (!targetPlayer) throw new Error("Target player not found");
    if (targetPlayer.id === playerId) throw new Error("Cannot guess your own Pokemon");

    if (targetPlayer.game.revealed) {
        throw new Error("This player's Pokemon has already been revealed");
    }

    const guessedPokemon = this.findPokemon(pokemonId);
    if (!guessedPokemon) throw new Error("Pokemon not found");

    const targetPokemon = targetPlayer.game.targetPokemon;
    if (!targetPokemon) throw new Error("Target Pokemon has not been selected");

    player.game.guesses += 1;

    const isCorrect =
        String(guessedPokemon.id).toLowerCase() ===
        String(targetPokemon.id).toLowerCase();

    if (isCorrect) {
        targetPlayer.game.revealed = true;

        const elapsedSeconds = Math.floor(
            (Date.now() - player.game.startTime) / 1000
        );

        const score = this.calculateScore(
            player.game.cluesUsed,
            elapsedSeconds
        );

        player.score += score;

        const gameFinished = this.isGameFinished(room);
        if (gameFinished) {
            room.status = "finished";
        }

        return {
            correct: true,
            guessedPokemon,
            targetPokemon,
            targetPlayerId: targetPlayer.id,
            score,
            totalScore: player.score,
            cluesUsed: player.game.cluesUsed,
            guesses: player.game.guesses,
            elapsedSeconds,
            gameFinished,
            autoRevealed: false
        };
    }

    // ===== WRONG GUESS =====

    // ⭐ Track wrongly guessed pokemon for THIS player against
    // THIS target only (so the frontend can disable them in the
    // UI). A room-wide list also disabled that Pokémon for the
    // opponent, whose target it may actually be.
    if (!player.game.wrongGuessesByTarget) {
        player.game.wrongGuessesByTarget = {};
    }
    if (!player.game.wrongGuessesByTarget[resolvedTargetId]) {
        player.game.wrongGuessesByTarget[resolvedTargetId] = [];
    }
    const myWrongGuesses =
        player.game.wrongGuessesByTarget[resolvedTargetId];
    if (!myWrongGuesses.includes(guessedPokemon.id)) {
        myWrongGuesses.push(guessedPokemon.id);
    }

    // ⭐ Total wrong guesses of THIS player (regardless of target)
    player.game.totalWrongGuesses = (player.game.totalWrongGuesses || 0) + 1;

    // ⭐ 20s guessing delay after a wrong guess
    player.game.wrongGuessCooldownUntil =
        Date.now() + WRONG_GUESS_COOLDOWN_MS;

    let autoRevealed = false;
    let gameFinished = false;
    let revealedPokemon = null;

    // ⭐ 5 wrong guesses -> the GUESSER's own pokemon is revealed (penalty)
    if (player.game.totalWrongGuesses >= MAX_WRONG_GUESSES) {
        player.game.revealed = true;
        autoRevealed = true;
        revealedPokemon = player.game.targetPokemon;

        gameFinished = this.isGameFinished(room);
        if (gameFinished) {
            room.status = "finished";
        }
    }

    return {
        correct: false,
        guessedPokemon,
        guesserName: player.name,
        targetPlayerId: targetPlayer.id,
        revealedPlayerId: autoRevealed ? playerId : null, // ⭐ who was revealed (the guesser)
        targetPokemon: autoRevealed ? revealedPokemon : null,
        score: 0,
        totalScore: player.score,
        cluesUsed: player.game.cluesUsed,
        guesses: player.game.guesses,
        wrongGuesses: [...myWrongGuesses],
        totalWrongGuesses: player.game.totalWrongGuesses,
        maxWrongGuesses: MAX_WRONG_GUESSES,
        cooldownSeconds: WRONG_GUESS_COOLDOWN_MS / 1000,
        autoRevealed,
        gameFinished
    };
}

    useClue(roomId, playerId, filterKey) {
        const room = roomManager.getRoom(roomId);

        if (!room) {
            throw new Error("Room not found");
        }

        if (room.status !== "playing") {
            throw new Error("Game is not in progress");
        }

        const player =
            roomManager.getPlayer(
                roomId,
                playerId
            );

        if (!player) {
            throw new Error("Player not found");
        }

        if (player.game.finished) {
            throw new Error(
                "You have already finished"
            );
        }

        if (!VALID_FILTER_KEYS.includes(filterKey)) {
            throw new Error(
                "Invalid filter key"
            );
        }

        player.game.cluesUsed += 1;

        return {
            filterKey,
            cluesUsed: player.game.cluesUsed
        };
    }

    async updateFilters(
        roomId,
        playerId,
        filters
    ) {
        const room =
            roomManager.getRoom(roomId);

        if (!room) {
            throw new Error("Room not found");
        }

        if (room.status !== "playing") {
            throw new Error(
                "Game is not in progress"
            );
        }

        const player =
            roomManager.getPlayer(
                roomId,
                playerId
            );

        if (!player) {
            throw new Error(
                "Player not found"
            );
        }

        if (player.game.finished) {
            throw new Error(
                "You have already finished"
            );
        }

        if (
            !filters ||
            typeof filters !== "object"
        ) {
            throw new Error(
                "Invalid filters"
            );
        }

        const updatedFilters = {
            ...player.game.filters
        };

        for (const key of VALID_FILTER_KEYS) {
            if (!(key in filters)) {
                continue;
            }

            updatedFilters[key] =
                filters[key];
        }

        // Save the filter
        player.game.filters =
            updatedFilters;

        // ⭐ Filter Pokémon
        const candidates =
            await pokemonFilterService.filterPokemon(
                updatedFilters
            );

        // ⭐ Update candidates
        player.game.candidates =
            candidates;

        return {
            filters: player.game.filters,
            candidates: player.game.candidates
        };
    }

    isGameFinished(room) {
        // Revealed players can no longer guess, so the game ends
        // when at most one unrevealed player remains.
        return (
            room.players.filter(
                (player) => !player.game.revealed
            ).length <= 1
        );
    }

    getScoreboard(room) {
        return {
            roomId: room.roomId,
            players: room.players
                .map(player => ({
                    id: player.id,
                    name: player.name,
                    score: player.score,
                    finished: player.game.finished,
                    guesses: player.game.guesses,
                    cluesUsed: player.game.cluesUsed
                }))
                .sort(
                    (a, b) =>
                        b.score - a.score
                )
        };
    }

    getFinalResults(room) {
        return {
            roomId: room.roomId,

            players: room.players
                .map(player => ({
                    id: player.id,
                    name: player.name,
                    // Guests always show 0
                    score: player.isGuest ? 0 : player.score,
                    guesses: player.game.guesses,
                    cluesUsed: player.game.cluesUsed,
                    targetPokemon:
                        player.game.targetPokemon
                }))
                .sort(
                    (a, b) =>
                        b.score - a.score
                )
        };
    }

    rematch(roomId, playerId) {
        const room = roomManager.getRoom(roomId);

        if (!room) {
            throw new Error("Room not found");
        }

        const player = roomManager.getPlayer(roomId, playerId);

        if (!player) {
            throw new Error("Player not found");
        }

        // ⭐ If the room was already rematched by someone else (status already "choosing"),
        // treat it as success, don't throw and don't reset again.
        if (room.status === "choosing") {
            return room;
        }

        if (room.status !== "finished") {
            throw new Error("Game has not finished");
        }

        this._resetRoomForRematch(room);

        return room;
    }

    // =============================================
    // REMATCH WITH OPPONENT CONSENT
    // A "Play Again" click only sends a request now.
    // The game restarts only when the opponent accepts
    // (or when both players request at the same time).
    // =============================================

    _resetRoomForRematch(room) {
        for (const currentPlayer of room.players) {
            currentPlayer.game.targetPokemon = null;
            currentPlayer.game.targetPlayerId = null;
            currentPlayer.game.candidates = [];

            currentPlayer.game.filters = {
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
                hasEvolution: null,
                mega: null,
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
            currentPlayer.game.wrongGuessesByTarget = {};
            currentPlayer.game.cluesUsed = 0;
            currentPlayer.game.guesses = 0;
            currentPlayer.game.startTime = null;
            currentPlayer.game.finished = false;
            currentPlayer.game.wrongGuesses = [];
            currentPlayer.game.totalWrongGuesses = 0;
            currentPlayer.game.wrongGuessCooldownUntil = null;
            currentPlayer.game.revealed = false; // ⭐ remember to reset this field if it was added before
        }

        // Clear the legacy room-wide list too, or last game's
        // wrong guesses stay disabled in the rematch.
        room.wrongGuesses = [];
        room.status = "choosing";
        room.rematchRequest = null;
    }

    _clearRematchTimer(room) {
        if (room.rematchRequest && room.rematchRequest.timer) {
            clearTimeout(room.rematchRequest.timer);
            room.rematchRequest.timer = null;
        }
    }

    _getOpponent(roomId, playerId) {
        const room = roomManager.getRoom(roomId);
        if (!room) return null;
        return room.players.find((p) => p.id !== playerId) || null;
    }

    // Player asks for a rematch. Returns:
    //  { requested: true, opponent }            -> waiting for opponent
    //  { alreadyRequested: true, opponent }    -> same player asked again
    //  { mutual: true, room }                  -> opponent had already asked
    requestRematch(roomId, playerId) {
        const room = roomManager.getRoom(roomId);

        if (!room) {
            throw new Error("Room not found");
        }

        const player = roomManager.getPlayer(roomId, playerId);

        if (!player) {
            throw new Error("Player not found");
        }

        if (room.status !== "finished") {
            throw new Error("Game has not finished");
        }

        const opponent = this._getOpponent(roomId, playerId);

        if (!opponent || opponent.connected === false) {
            throw new Error("Opponent has left the room");
        }

        const pending = room.rematchRequest;

        if (pending) {
            // I already asked -> idempotent
            if (pending.from === playerId) {
                return { alreadyRequested: true, opponent };
            }
            // Opponent asked first -> mutual consent, start now
            this._clearRematchTimer(room);
            this._resetRoomForRematch(room);
            return { mutual: true, room };
        }

        room.rematchRequest = {
            from: playerId,
            fromName: player.name,
            at: Date.now(),
            timer: null
        };

        return { requested: true, opponent };
    }

    // Opponent answers the pending request.
    respondRematch(roomId, playerId, accept) {
        const room = roomManager.getRoom(roomId);

        if (!room) {
            throw new Error("Room not found");
        }

        const player = roomManager.getPlayer(roomId, playerId);

        if (!player) {
            throw new Error("Player not found");
        }

        const pending = room.rematchRequest;

        if (!pending || pending.from === playerId) {
            throw new Error("No rematch request to respond to");
        }

        const requester = roomManager.getPlayer(roomId, pending.from);

        this._clearRematchTimer(room);
        room.rematchRequest = null;

        if (accept) {
            this._resetRoomForRematch(room);
            return { accepted: true, room, requester };
        }

        return { declined: true, byPlayer: player, requester };
    }

    // Requester takes the request back.
    cancelRematch(roomId, playerId) {
        const room = roomManager.getRoom(roomId);

        if (!room) {
            throw new Error("Room not found");
        }

        const pending = room.rematchRequest;

        if (!pending || pending.from !== playerId) {
            return { cancelled: false };
        }

        this._clearRematchTimer(room);
        room.rematchRequest = null;

        return { cancelled: true };
    }
}

module.exports = new GameManager();