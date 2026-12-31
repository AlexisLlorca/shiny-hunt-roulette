import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Script generador de data/pokemon.json a partir de PokéAPI v2.
 * Descarga las 9 generaciones y las Pokédex regionales de cada juego,
 * clasifica categorías (legendario, ultraente, singular), marca shiny locks,
 * diferencias de género y formas regionales/especiales, y exporta el JSON final.
 */
public class FetchPokemon {

    private static final HttpClient client = HttpClient.newHttpClient();

    // Expresión regular para extraer (nombre, id) de cualquier JSON de PokéAPI
    private static final Pattern SPECIES_PATTERN = Pattern.compile(
            "\"name\"\\s*:\\s*\"([^\"]+)\"\\s*,\\s*\"url\"\\s*:\\s*\"https://pokeapi\\.co/api/v2/pokemon-species/(\\d+)/\""
    );

    private static final Pattern POKEMON_FORM_PATTERN = Pattern.compile(
            "\"name\"\\s*:\\s*\"([^\"]+)\"\\s*,\\s*\"url\"\\s*:\\s*\"https://pokeapi\\.co/api/v2/pokemon/(\\d+)/\""
    );

    record Pokemon(int id, String name, int gen) {}
    record Variant(String key, String kind, String label, int spriteId) {}

    // Conjuntos de clasificación por ID de Pokédex Nacional
    private static final Set<Integer> ULTRA_BEASTS = Set.of(
            793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806
    );

    private static final Set<Integer> MYTHICALS = Set.of(
            151, 251, 385, 386, 489, 490, 491, 492, 493, 494,
            647, 648, 649, 719, 720, 721, 801, 802, 807, 808,
            809, 893, 1025
    );

    private static final Set<Integer> LEGENDARIES = Set.of(
            144, 145, 146, 150, 243, 244, 245, 249, 250,
            377, 378, 379, 380, 381, 382, 383, 384,
            480, 481, 482, 483, 484, 485, 486, 487, 488,
            638, 639, 640, 641, 642, 643, 644, 645, 646,
            716, 717, 718, 772, 773, 785, 786, 787, 788, 789, 790, 791, 792, 800,
            888, 889, 890, 891, 892, 894, 895, 896, 897, 898, 905,
            1001, 1002, 1003, 1004, 1007, 1008, 1014, 1015, 1016, 1017, 1024
    );

    // Pokémon con shiny lock global (no cazables shiny de forma legal actualmente)
    private static final Set<Integer> SHINY_LOCKED = Set.of(
            494, 647, 720, 721, 789, 790, 801, 802, 891, 892, 893,
            896, 897, 898, 1001, 1002, 1003, 1004, 1007, 1008,
            1009, 1010, 1014, 1015, 1016, 1017, 1020, 1021, 1022, 1023, 1024, 1025
    );

    // Especies con diferencias visuales notables entre macho y hembra
    private static final Set<Integer> GENDER_DIFF = Set.of(
            3, 12, 19, 20, 25, 26, 41, 42, 44, 45, 64, 65, 84, 85, 97, 111, 112, 118, 119, 123, 129, 130, 133,
            154, 165, 166, 178, 185, 186, 190, 194, 195, 198, 202, 203, 207, 208, 212, 214, 215, 217, 221, 224, 229, 232,
            255, 256, 257, 267, 269, 272, 274, 275, 307, 308, 315, 316, 317, 322, 323, 332, 350, 369,
            396, 397, 398, 399, 400, 401, 402, 403, 404, 405, 407, 415, 417, 418, 419, 424, 443, 444, 445, 449, 450, 453, 454, 456, 457, 459, 460, 461, 464, 465, 473,
            521, 592, 593, 668, 678, 876, 902, 916
    );

    // Especies con ratio de género muy desequilibrado (12.5% hembra) que dan bonus de rareza
    private static final Set<Integer> RARE_FEMALE = Set.of(
            1, 4, 7, 133, 138, 140, 142, 152, 155, 158, 175, 252, 255, 258,
            387, 390, 393, 415, 447, 495, 498, 501, 650, 653, 656, 722, 725, 728,
            757, 810, 813, 816, 906, 909, 912
    );

    // Formas regionales y formas especiales populares para registrar en la ShinyDex
    private static final Map<Integer, List<String>> SPECIAL_FORMS = Map.ofEntries(
            Map.entry(19, List.of("Normal", "Alola")),
            Map.entry(20, List.of("Normal", "Alola")),
            Map.entry(26, List.of("Normal", "Alola")),
            Map.entry(27, List.of("Normal", "Alola")),
            Map.entry(28, List.of("Normal", "Alola")),
            Map.entry(37, List.of("Normal", "Alola")),
            Map.entry(38, List.of("Normal", "Alola")),
            Map.entry(50, List.of("Normal", "Alola")),
            Map.entry(51, List.of("Normal", "Alola")),
            Map.entry(52, List.of("Normal", "Alola", "Galar")),
            Map.entry(53, List.of("Normal", "Alola")),
            Map.entry(58, List.of("Normal", "Hisui")),
            Map.entry(59, List.of("Normal", "Hisui")),
            Map.entry(74, List.of("Normal", "Alola")),
            Map.entry(75, List.of("Normal", "Alola")),
            Map.entry(76, List.of("Normal", "Alola")),
            Map.entry(77, List.of("Normal", "Galar")),
            Map.entry(78, List.of("Normal", "Galar")),
            Map.entry(79, List.of("Normal", "Galar")),
            Map.entry(80, List.of("Normal", "Galar")),
            Map.entry(83, List.of("Normal", "Galar")),
            Map.entry(88, List.of("Normal", "Alola")),
            Map.entry(89, List.of("Normal", "Alola")),
            Map.entry(100, List.of("Normal", "Hisui")),
            Map.entry(101, List.of("Normal", "Hisui")),
            Map.entry(103, List.of("Normal", "Alola")),
            Map.entry(105, List.of("Normal", "Alola")),
            Map.entry(110, List.of("Normal", "Galar")),
            Map.entry(122, List.of("Normal", "Galar")),
            Map.entry(128, List.of("Normal", "Paldea Combate", "Paldea Ardiente", "Paldea Acuática")),
            Map.entry(144, List.of("Normal", "Galar")),
            Map.entry(145, List.of("Normal", "Galar")),
            Map.entry(146, List.of("Normal", "Galar")),
            Map.entry(157, List.of("Normal", "Hisui")),
            Map.entry(194, List.of("Normal", "Paldea")),
            Map.entry(199, List.of("Normal", "Galar")),
            Map.entry(201, List.of("A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "!", "?")),
            Map.entry(211, List.of("Normal", "Hisui")),
            Map.entry(215, List.of("Normal", "Hisui")),
            Map.entry(222, List.of("Normal", "Galar")),
            Map.entry(263, List.of("Normal", "Galar")),
            Map.entry(264, List.of("Normal", "Galar")),
            Map.entry(386, List.of("Normal", "Ataque", "Defensa", "Velocidad")),
            Map.entry(422, List.of("Mar Oeste", "Mar Este")),
            Map.entry(423, List.of("Mar Oeste", "Mar Este")),
            Map.entry(479, List.of("Normal", "Calor", "Lavado", "Frío", "Ventilador", "Corte")),
            Map.entry(503, List.of("Normal", "Hisui")),
            Map.entry(549, List.of("Normal", "Hisui")),
            Map.entry(554, List.of("Normal", "Galar")),
            Map.entry(555, List.of("Normal", "Galar")),
            Map.entry(562, List.of("Normal", "Galar")),
            Map.entry(570, List.of("Normal", "Hisui")),
            Map.entry(571, List.of("Normal", "Hisui")),
            Map.entry(618, List.of("Normal", "Galar")),
            Map.entry(628, List.of("Normal", "Hisui")),
            Map.entry(666, List.of("Pradera", "Polar", "Tundra", "Continental", "Jardín", "Elegante", "Vergel", "Moderno", "Marino", "Archipiélago", "Estepa", "Desierto", "Oasis", "Río", "Monzón", "Pantano", "Solar", "Océano", "Jungla", "Fantasía")),
            Map.entry(705, List.of("Normal", "Hisui")),
            Map.entry(706, List.of("Normal", "Hisui")),
            Map.entry(713, List.of("Normal", "Hisui")),
            Map.entry(724, List.of("Normal", "Hisui")),
            Map.entry(741, List.of("Apasionado", "Animado", "Plácido", "Refinado")),
            Map.entry(745, List.of("Diurno", "Nocturno", "Crepuscular")),
            Map.entry(774, List.of("Rojo", "Naranja", "Amarillo", "Verde", "Azul", "Añil", "Violeta")),
            Map.entry(849, List.of("Aguda", "Grave")),
            Map.entry(854, List.of("Falsificada", "Genuina")),
            Map.entry(869, List.of("Crema Vainilla", "Crema Rubí", "Crema Matcha", "Crema Menta", "Crema Limón", "Crema Salada", "Mezcla Rubí", "Mezcla Caramelo", "Tres Sabores")),
            Map.entry(925, List.of("Familia de 4", "Familia de 3")),
            Map.entry(931, List.of("Verde", "Azul", "Amarillo", "Blanco")),
            Map.entry(978, List.of("Curvada", "Lánguida", "Recta")),
            Map.entry(982, List.of("Binodular", "Trinodular")),
            Map.entry(1012, List.of("Opulenta", "Mediocre"))
    );

    // Exclusivos de versión según Serebii (para excluir los de la versión contraria)
    private static final Set<Integer> GOLD_EXCL = Set.of(56, 57, 58, 59, 167, 168, 207, 225, 226, 227);
    private static final Set<Integer> SILVER_EXCL = Set.of(37, 38, 52, 53, 165, 166, 216, 217, 225, 227);

    private static final Set<Integer> FR_EXCL = Set.of(23, 24, 43, 44, 45, 54, 55, 58, 59, 90, 91, 123, 125, 182, 211, 212, 225, 227);
    private static final Set<Integer> LG_EXCL = Set.of(27, 28, 37, 38, 69, 70, 71, 79, 80, 120, 121, 126, 127, 183, 184, 199, 224, 226);

    private static final Set<Integer> RUBY_EXCL = Set.of(273, 274, 275, 303, 335, 338, 381, 383);
    private static final Set<Integer> SAPPHIRE_EXCL = Set.of(270, 271, 272, 302, 336, 337, 380, 382);

    private static final Set<Integer> DIAMOND_EXCL = Set.of(86, 87, 123, 198, 212, 246, 247, 248, 261, 262, 304, 305, 306, 352, 408, 409, 430, 434, 435, 483);
    private static final Set<Integer> PEARL_EXCL = Set.of(79, 80, 127, 199, 200, 228, 229, 234, 363, 364, 365, 371, 372, 373, 410, 411, 429, 431, 432, 484);

    private static final Set<Integer> HG_EXCL = Set.of(56, 57, 58, 59, 167, 168, 207, 226, 231, 232, 302, 316, 317, 343, 344, 382);
    private static final Set<Integer> SS_EXCL = Set.of(37, 38, 52, 53, 165, 166, 216, 217, 225, 227, 303, 316, 317, 383);

    private static final Set<Integer> BLACK_EXCL = Set.of(13, 14, 15, 198, 228, 229, 313, 430, 546, 547, 574, 575, 576, 629, 630, 641, 643);
    private static final Set<Integer> WHITE_EXCL = Set.of(10, 11, 12, 46, 47, 200, 261, 262, 314, 429, 548, 549, 577, 578, 579, 627, 628, 642, 644);

    private static final Set<Integer> X_EXCL = Set.of(120, 121, 127, 228, 229, 261, 262, 304, 305, 306, 345, 346, 347, 348, 539, 684, 685, 692, 693, 716);
    private static final Set<Integer> Y_EXCL = Set.of(90, 91, 138, 139, 140, 141, 214, 246, 247, 248, 309, 310, 509, 510, 538, 682, 683, 690, 691, 717);

    private static final Set<Integer> SUN_EXCL = Set.of(37, 38, 408, 409, 546, 547, 564, 565, 627, 628, 766, 776, 791, 794, 798);
    private static final Set<Integer> MOON_EXCL = Set.of(27, 28, 410, 411, 548, 549, 566, 567, 629, 630, 765, 780, 792, 795, 797);

    private static final Set<Integer> US_EXCL = Set.of(37, 38, 228, 229, 408, 409, 546, 547, 564, 565, 627, 628, 692, 693, 766, 776, 791, 794, 798, 806);
    private static final Set<Integer> UM_EXCL = Set.of(27, 28, 309, 310, 410, 411, 548, 549, 566, 567, 629, 630, 690, 691, 765, 780, 792, 795, 797, 805);

    private static final Set<Integer> LGP_EXCL = Set.of(27, 28, 43, 44, 45, 56, 57, 58, 59, 88, 89, 123);
    private static final Set<Integer> LGE_EXCL = Set.of(23, 24, 37, 38, 52, 53, 69, 70, 71, 109, 110, 127);

    private static final Set<Integer> SWORD_EXCL = Set.of(83, 127, 273, 274, 275, 303, 338, 371, 372, 373, 554, 555, 559, 560, 574, 575, 576, 627, 628, 633, 634, 635, 684, 685, 692, 693, 766, 776, 782, 783, 784, 841, 865, 874, 888, 894);
    private static final Set<Integer> SHIELD_EXCL = Set.of(77, 78, 214, 222, 246, 247, 248, 270, 271, 272, 302, 337, 443, 444, 445, 453, 454, 577, 578, 579, 629, 630, 682, 683, 690, 691, 704, 705, 706, 765, 780, 842, 864, 875, 889, 895);

    private static final Set<Integer> VIOLET_EXCL = Set.of(
            200, 316, 317, 371, 372, 373, 429, 692, 693, 766, 875, 885, 886, 887,
            937, 990, 991, 992, 993, 994, 995, 1006, 1008, 1010, 1022, 1023
    );

    private static final Set<Integer> SCARLET_EXCL = Set.of(
            246, 247, 248, 425, 426, 434, 435, 633, 634, 635, 690, 691, 765, 874,
            936, 984, 985, 986, 987, 988, 989, 1005, 1007, 1009, 1020, 1021
    );

    public static String fetchJson(String url) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("User-Agent", "ShinyHuntRoulette/1.0")
                .GET()
                .build();

        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new RuntimeException("Error HTTP " + response.statusCode() + " en " + url);
        }
        return response.body();
    }

    public static Map<Integer, String> extractSpecies(String json) {
        Map<Integer, String> result = new TreeMap<>();
        Matcher matcher = SPECIES_PATTERN.matcher(json);
        while (matcher.find()) {
            String name = matcher.group(1);
            int id = Integer.parseInt(matcher.group(2));
            result.put(id, name);
        }
        return result;
    }

    public static String getCategory(int id) {
        if (ULTRA_BEASTS.contains(id)) return "ultrabeast";
        if (MYTHICALS.contains(id)) return "mythical";
        if (LEGENDARIES.contains(id)) return "legendary";
        return "normal";
    }

    public static boolean isShinyAvailable(int id) {
        return !SHINY_LOCKED.contains(id);
    }

    public static String formatName(String raw) {
        if (raw == null || raw.isEmpty()) return raw;
        String[] parts = raw.split("-");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append("-");
            if (!parts[i].isEmpty()) {
                sb.append(Character.toUpperCase(parts[i].charAt(0))).append(parts[i].substring(1));
            }
        }
        return sb.toString();
    }

    private static final Map<String, String> dexCache = new HashMap<>();

    public static void addGameFromPokedex(
            Map<Integer, Set<String>> gamesByPokemon,
            String gameId,
            String dexName,
            Set<Integer> excluded
    ) throws Exception {
        String json = dexCache.get(dexName);
        if (json == null) {
            System.out.println("Descargando Pokédex '" + dexName + "'...");
            json = fetchJson("https://pokeapi.co/api/v2/pokedex/" + dexName);
            dexCache.put(dexName, json);
        }

        for (int pokeId : extractSpecies(json).keySet()) {
            if (excluded.contains(pokeId)) continue;
            if (!gamesByPokemon.containsKey(pokeId)) {
                gamesByPokemon.put(pokeId, new LinkedHashSet<>());
            }
            gamesByPokemon.get(pokeId).add(gameId);
        }
    }

    public static void main(String[] args) throws Exception {
        // 1. Descargar las 9 generaciones (1025 Pokémon ordenados por ID)
        Map<Integer, Pokemon> pokedex = new TreeMap<>();
        for (int gen = 1; gen <= 9; gen++) {
            System.out.println("Descargando Generación " + gen + "...");
            String json = fetchJson("https://pokeapi.co/api/v2/generation/" + gen);
            for (var entry : extractSpecies(json).entrySet()) {
                pokedex.put(entry.getKey(), new Pokemon(entry.getKey(), entry.getValue(), gen));
            }
        }

        // 2. Relacionar cada versión individual con sus Pokédex restando los exclusivos de la versión hermana
        Map<Integer, Set<String>> gamesByPokemon = new HashMap<>();
        Set<Integer> none = Set.of();

        // GBC
        addGameFromPokedex(gamesByPokemon, "gold", "original-johto", SILVER_EXCL);
        addGameFromPokedex(gamesByPokemon, "silver", "original-johto", GOLD_EXCL);
        addGameFromPokedex(gamesByPokemon, "crystal", "original-johto", none);

        // GBA
        addGameFromPokedex(gamesByPokemon, "ruby", "hoenn", SAPPHIRE_EXCL);
        addGameFromPokedex(gamesByPokemon, "sapphire", "hoenn", RUBY_EXCL);
        addGameFromPokedex(gamesByPokemon, "emerald", "hoenn", none);
        addGameFromPokedex(gamesByPokemon, "fr", "kanto", LG_EXCL);
        addGameFromPokedex(gamesByPokemon, "lg", "kanto", FR_EXCL);

        // DS
        addGameFromPokedex(gamesByPokemon, "diamond", "original-sinnoh", PEARL_EXCL);
        addGameFromPokedex(gamesByPokemon, "pearl", "original-sinnoh", DIAMOND_EXCL);
        addGameFromPokedex(gamesByPokemon, "platinum", "extended-sinnoh", none);
        addGameFromPokedex(gamesByPokemon, "hg", "updated-johto", SS_EXCL);
        addGameFromPokedex(gamesByPokemon, "ss", "updated-johto", HG_EXCL);
        addGameFromPokedex(gamesByPokemon, "black", "original-unova", WHITE_EXCL);
        addGameFromPokedex(gamesByPokemon, "white", "original-unova", BLACK_EXCL);
        addGameFromPokedex(gamesByPokemon, "black2", "updated-unova", WHITE_EXCL);
        addGameFromPokedex(gamesByPokemon, "white2", "updated-unova", BLACK_EXCL);

        // 3DS
        addGameFromPokedex(gamesByPokemon, "x", "kalos-central", Y_EXCL);
        addGameFromPokedex(gamesByPokemon, "x", "kalos-coastal", Y_EXCL);
        addGameFromPokedex(gamesByPokemon, "x", "kalos-mountain", Y_EXCL);
        addGameFromPokedex(gamesByPokemon, "y", "kalos-central", X_EXCL);
        addGameFromPokedex(gamesByPokemon, "y", "kalos-coastal", X_EXCL);
        addGameFromPokedex(gamesByPokemon, "y", "kalos-mountain", X_EXCL);
        addGameFromPokedex(gamesByPokemon, "or", "updated-hoenn", SAPPHIRE_EXCL);
        addGameFromPokedex(gamesByPokemon, "as", "updated-hoenn", RUBY_EXCL);
        addGameFromPokedex(gamesByPokemon, "sun", "original-alola", MOON_EXCL);
        addGameFromPokedex(gamesByPokemon, "moon", "original-alola", SUN_EXCL);
        addGameFromPokedex(gamesByPokemon, "us", "updated-alola", UM_EXCL);
        addGameFromPokedex(gamesByPokemon, "um", "updated-alola", US_EXCL);

        // Switch
        addGameFromPokedex(gamesByPokemon, "lgp", "letsgo-kanto", LGE_EXCL);
        addGameFromPokedex(gamesByPokemon, "lge", "letsgo-kanto", LGP_EXCL);
        addGameFromPokedex(gamesByPokemon, "fr_switch", "kanto", LG_EXCL);
        addGameFromPokedex(gamesByPokemon, "lg_switch", "kanto", FR_EXCL);
        addGameFromPokedex(gamesByPokemon, "sword", "galar", SHIELD_EXCL);
        addGameFromPokedex(gamesByPokemon, "sword", "isle-of-armor", SHIELD_EXCL);
        addGameFromPokedex(gamesByPokemon, "sword", "crown-tundra", SHIELD_EXCL);
        addGameFromPokedex(gamesByPokemon, "shield", "galar", SWORD_EXCL);
        addGameFromPokedex(gamesByPokemon, "shield", "isle-of-armor", SWORD_EXCL);
        addGameFromPokedex(gamesByPokemon, "shield", "crown-tundra", SWORD_EXCL);
        addGameFromPokedex(gamesByPokemon, "bd", "original-sinnoh", PEARL_EXCL);
        addGameFromPokedex(gamesByPokemon, "sp", "original-sinnoh", DIAMOND_EXCL);
        addGameFromPokedex(gamesByPokemon, "pla", "hisui", none);
        addGameFromPokedex(gamesByPokemon, "scarlet", "paldea", VIOLET_EXCL);
        addGameFromPokedex(gamesByPokemon, "scarlet", "kitakami", VIOLET_EXCL);
        addGameFromPokedex(gamesByPokemon, "scarlet", "blueberry", VIOLET_EXCL);
        addGameFromPokedex(gamesByPokemon, "violet", "paldea", SCARLET_EXCL);
        addGameFromPokedex(gamesByPokemon, "violet", "kitakami", SCARLET_EXCL);
        addGameFromPokedex(gamesByPokemon, "violet", "blueberry", SCARLET_EXCL);
        addGameFromPokedex(gamesByPokemon, "plza", "lumiose-city", none);
        addGameFromPokedex(gamesByPokemon, "plza", "hyperspace", none);

        // 2.5. Shiny locks específicos por juego (Legendarios/Singulares bloqueados en ese juego concreto)
        Set<Integer> allSpecial = new HashSet<>();
        allSpecial.addAll(LEGENDARIES);
        allSpecial.addAll(ULTRA_BEASTS);
        allSpecial.addAll(MYTHICALS);

        // En Leyendas Arceus, Escarlata, Púrpura, X/Y, Sol/Luna y Z-A los legendarios de historia están shiny-locked
        for (int spId : allSpecial) {
            Set<String> g = gamesByPokemon.get(spId);
            if (g != null) {
                g.removeAll(Set.of("pla", "scarlet", "violet", "x", "y", "sun", "moon", "plza"));
            }
        }
        // En Leyendas Pokémon: Z-A (DLC Megadimensión), Latias, Latios y Espadachines Místicos SÍ son cazables shiny
        for (int zaLeg : List.of(380, 381, 638, 639, 640)) {
            gamesByPokemon.computeIfAbsent(zaLeg, k -> new LinkedHashSet<>()).add("plza");
        }
        // En Espada/Escudo: Zacian (888), Zamazenta (889), Eternatus (890) y Aves de Galar están shiny-locked in-game
        for (int lockedSwSh : List.of(888, 889, 890)) {
            Set<String> g = gamesByPokemon.get(lockedSwSh);
            if (g != null) g.removeAll(Set.of("sword", "shield"));
        }

        // 2.6. Legendarios y Ultraentes cazables shiny en Aventura Dinamax (Espada/Escudo), Ultraumbral (US/UM) y Parque Hansa (BD/SP)
        List<Integer> daCommon = List.of(150, 243, 244, 245, 384, 480, 481, 482, 485, 487, 488, 645, 646, 718, 785, 786, 787, 788, 793, 794, 795, 796, 797, 798, 799, 800, 805, 806);
        List<Integer> daSword  = List.of(250, 381, 383, 483, 641, 643, 716, 791);
        List<Integer> daShield = List.of(249, 380, 382, 484, 642, 644, 717, 792);

        for (int id : daCommon) {
            gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("sword");
            gamesByPokemon.get(id).add("shield");
        }
        for (int id : daSword)  gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("sword");
        for (int id : daShield) gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("shield");

        // Ultraumbral (Ultrasol / Ultraluna)
        List<Integer> uwCommon = List.of(144, 145, 146, 150, 245, 377, 378, 379, 384, 480, 481, 482, 487, 488, 638, 639, 640, 645, 646);
        List<Integer> uwUS = List.of(243, 250, 381, 383, 483, 485, 641, 643, 716);
        List<Integer> uwUM = List.of(244, 249, 380, 382, 484, 486, 642, 644, 717);

        for (int id : uwCommon) {
            gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("us");
            gamesByPokemon.get(id).add("um");
        }
        for (int id : uwUS) gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("us");
        for (int id : uwUM) gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("um");

        // Parque Hansa (Diamante Brillante / Perla Reluciente)
        List<Integer> ramanasCommon = List.of(150, 377, 378, 379, 380, 381, 382, 383, 384, 480, 481, 482, 485, 486, 487, 488);
        List<Integer> ramanasBD = List.of(243, 244, 245, 250, 483);
        List<Integer> ramanasSP = List.of(144, 145, 146, 249, 484);

        for (int id : ramanasCommon) {
            gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("bd");
            gamesByPokemon.get(id).add("sp");
        }
        for (int id : ramanasBD) gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("bd");
        for (int id : ramanasSP) gamesByPokemon.computeIfAbsent(id, k -> new LinkedHashSet<>()).add("sp");

        // 2.7. Disponibilidad REAL de Singulares (Mythicals): no heredan juegos de la Pokédex regional,
        // solo los juegos concretos donde realmente son cazables shiny (respetando shiny locks)
        for (int mythId : MYTHICALS) {
            gamesByPokemon.remove(mythId);
        }
        Map<Integer, List<String>> realMythicalGames = Map.ofEntries(
                Map.entry(151, List.of("emerald", "go")),                                   // Mew (Mapa Viejo / GO)
                Map.entry(251, List.of("crystal", "go")),                                   // Celebi (Cristal CV / GO)
                Map.entry(385, List.of("ruby", "sapphire", "go")),                          // Jirachi (Bonus Disc / GO)
                Map.entry(386, List.of("fr", "lg", "fr_switch", "lg_switch", "emerald", "go")), // Deoxys (Isla Origen / GO)
                Map.entry(489, List.of("diamond", "pearl", "platinum", "hg", "ss", "black", "white", "black2", "white2", "x", "y", "or", "as", "sun", "moon", "us", "um", "bd", "sp", "scarlet", "violet")), // Phione (crianza)
                Map.entry(490, List.of("diamond", "pearl", "platinum")),                    // Manaphy (Huevo Ranger)
                Map.entry(491, List.of("diamond", "pearl", "platinum", "bd", "sp", "go")),  // Darkrai (Isla Lunanueva / GO)
                Map.entry(492, List.of("diamond", "pearl", "platinum", "bd", "sp", "go")),  // Shaymin (Paraíso Floral / GO)
                Map.entry(493, List.of("bd", "sp")),                                        // Arceus (Sala del Origen BDSP)
                Map.entry(649, List.of("go")),                                              // Genesect (Incursiones GO)
                Map.entry(808, List.of("go")),                                              // Meltan (Caja Misteriosa GO)
                Map.entry(809, List.of("go"))                                               // Melmetal (Evolución GO)
        );
        for (var e : realMythicalGames.entrySet()) {
            gamesByPokemon.put(e.getKey(), new LinkedHashSet<>(e.getValue()));
        }

        // Pokémon GO: disponible para los Pokémon con shiny desbloqueado (salvo Singulares ya definidos arriba)
        for (int id : pokedex.keySet()) {
            if (isShinyAvailable(id) && !MYTHICALS.contains(id)) {
                if (!gamesByPokemon.containsKey(id)) {
                    gamesByPokemon.put(id, new LinkedHashSet<>());
                }
                gamesByPokemon.get(id).add("go");
            }
        }

        // 2.8. Descargar IDs de formas regionales (Alola/Galar/Hisui/Paldea) y Gigamax desde /api/v2/pokemon
        System.out.println("Descargando catálogo de formas regionales y Gigamax...");
        String allFormsJson = fetchJson("https://pokeapi.co/api/v2/pokemon?limit=2000");
        Map<String, Integer> idBySlug = new HashMap<>();
        for (Pokemon p : pokedex.values()) {
            idBySlug.put(p.name().toLowerCase(), p.id());
        }

        Map<Integer, List<Variant>> variantsByPokemon = new HashMap<>();
        Matcher fm = POKEMON_FORM_PATTERN.matcher(allFormsJson);
        while (fm.find()) {
            String slug = fm.group(1);
            int formId = Integer.parseInt(fm.group(2));
            if (formId <= 1025) continue;

            String kind = null;
            String label = null;
            String baseSlug = null;

            if (slug.endsWith("-gmax")) {
                kind = "gmax";
                label = "Gigamax";
                baseSlug = slug.substring(0, slug.length() - 5);
            } else if (slug.endsWith("-alola")) {
                kind = "regional";
                label = "Alola";
                baseSlug = slug.substring(0, slug.length() - 6);
            } else if (slug.endsWith("-galar")) {
                kind = "regional";
                label = "Galar";
                baseSlug = slug.substring(0, slug.length() - 6);
            } else if (slug.endsWith("-hisui")) {
                kind = "regional";
                label = "Hisui";
                baseSlug = slug.substring(0, slug.length() - 6);
            } else if (slug.endsWith("-paldea")) {
                kind = "regional";
                label = "Paldea";
                baseSlug = slug.substring(0, slug.length() - 7);
            } else if (slug.startsWith("tauros-paldea-")) {
                kind = "regional";
                String sub = slug.substring("tauros-paldea-".length());
                label = sub.contains("combat") ? "Paldea Combate" : sub.contains("blaze") ? "Paldea Ardiente" : "Paldea Acuática";
                baseSlug = "tauros";
            }

            if (kind != null && baseSlug != null) {
                // Caso especial toxtricity-amped-gmax / urshifu-single-strike-gmax -> evitamos duplicados
                if (baseSlug.equals("toxtricity-amped")) baseSlug = "toxtricity";
                else if (baseSlug.equals("toxtricity-low-key")) continue;
                else if (baseSlug.equals("urshifu-single-strike")) baseSlug = "urshifu";
                else if (baseSlug.equals("urshifu-rapid-strike")) continue;

                Integer baseId = idBySlug.get(baseSlug);
                if (baseId != null) {
                    String vKey = kind.equals("gmax") ? "gmax" : slug.substring(baseSlug.length() + 1);
                    variantsByPokemon.computeIfAbsent(baseId, k -> new ArrayList<>())
                            .add(new Variant(vKey, kind, label, formId));
                }
            }
        }

        // 3. Construir el archivo JSON final con StringBuilder
        StringBuilder sb = new StringBuilder();
        sb.append("[\n");

        int count = 0;
        int total = pokedex.size();
        for (Pokemon p : pokedex.values()) {
            count++;
            String category = getCategory(p.id());
            boolean shinyAvailable = isShinyAvailable(p.id());
            boolean hasGenderDiff = GENDER_DIFF.contains(p.id());
            boolean rareFemale = RARE_FEMALE.contains(p.id());
            List<String> forms = new ArrayList<>(SPECIAL_FORMS.getOrDefault(p.id(), List.of()));
            List<Variant> variants = variantsByPokemon.getOrDefault(p.id(), List.of());
            for (Variant v : variants) {
                if (!forms.contains(v.label())) {
                    if (forms.isEmpty()) forms.add("Normal");
                    forms.add(v.label());
                }
            }
            Set<String> games = shinyAvailable
                    ? gamesByPokemon.getOrDefault(p.id(), Set.of())
                    : Set.of();

            sb.append("  {");
            sb.append("\"id\":").append(p.id()).append(",");
            sb.append("\"name\":\"").append(formatName(p.name())).append("\",");
            sb.append("\"gen\":").append(p.gen()).append(",");
            sb.append("\"category\":\"").append(category).append("\",");
            sb.append("\"shinyAvailable\":").append(shinyAvailable).append(",");
            sb.append("\"hasGenderDiff\":").append(hasGenderDiff).append(",");
            sb.append("\"rareFemale\":").append(rareFemale).append(",");

            sb.append("\"forms\":[");
            for (int i = 0; i < forms.size(); i++) {
                if (i > 0) sb.append(",");
                sb.append("\"").append(forms.get(i)).append("\"");
            }
            sb.append("],");

            sb.append("\"variants\":[");
            for (int i = 0; i < variants.size(); i++) {
                Variant v = variants.get(i);
                if (i > 0) sb.append(",");
                sb.append("{\"key\":\"").append(v.key()).append("\",");
                sb.append("\"kind\":\"").append(v.kind()).append("\",");
                sb.append("\"label\":\"").append(v.label()).append("\",");
                sb.append("\"spriteId\":").append(v.spriteId()).append("}");
            }
            sb.append("],");

            sb.append("\"games\":[");
            int gCount = 0;
            for (String g : games) {
                if (gCount++ > 0) sb.append(",");
                sb.append("\"").append(g).append("\"");
            }
            sb.append("]}");
            if (count < total) sb.append(",");
            sb.append("\n");
        }
        sb.append("]\n");

        // 4. Escribir data/pokemon.json en disco
        Path output = Path.of("data/pokemon.json");
        Files.writeString(output, sb.toString());
        System.out.println("\n¡Éxito! Generados " + total + " Pokémon en: " + output.toAbsolutePath());
    }
}
