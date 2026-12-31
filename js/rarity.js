// Formas extremadamente raras que dan bonus extra de puntuación
const ULTRA_RARE_FORMS = new Set([
    'Familia de 3',
    'Genuina',
    'Trinodular',
    'Opulenta',
    'Crepuscular',
]);

/**
 * Calcula los puntos y el rango (tier) de un shiny capturado.
 */
export function calculateShinyValue({ pokemon, method, gender = 'unknown', form = 'Normal' }) {
    let points = 0;
    const reasons = [];

    // 1. Puntos según la probabilidad del método (odds)
    const odds = method?.odds ?? 4096;
    let oddsPoints = 10;
    if (odds >= 8192) oddsPoints = 55;
    else if (odds >= 4096) oddsPoints = 40;
    else if (odds >= 1000) oddsPoints = 28;
    else if (odds >= 500) oddsPoints = 20;
    else if (odds >= 150) oddsPoints = 14;

    points += oddsPoints;
    reasons.push(`Método 1/${odds}: +${oddsPoints}`);

    // 2. Puntos por categoría de especie
    const categoryBonus = {
        normal: 5,
        ultrabeast: 20,
        legendary: 25,
        mythical: 35,
    }[pokemon?.category] ?? 5;

    points += categoryBonus;
    reasons.push(`Categoría (${pokemon?.category || 'normal'}): +${categoryBonus}`);

    // 3. Bonus por género raro (12,5% hembra en Combee, Salandit, iniciales...)
    if (pokemon?.rareFemale && gender === 'female') {
        points += 20;
        reasons.push('Hembra rara (12,5%): +20');
    } else if (pokemon?.hasGenderDiff && (gender === 'male' || gender === 'female')) {
        points += 5;
        reasons.push('Diferencia de género: +5');
    }

    // 4. Bonus por forma especial o regional
    if (form && form !== 'Normal') {
        if (ULTRA_RARE_FORMS.has(form)) {
            points += 25;
            reasons.push(`Forma ultra rara (${form}): +25`);
        } else {
            points += 8;
            reasons.push(`Forma (${form}): +8`);
        }
    }

    return {
        points,
        tier: getTierFromPoints(points),
        reasons,
    };
}

export function getTierFromPoints(points) {
    if (points >= 90) return { id: 'grail', label: 'Grial', color: '#f59e0b' };
    if (points >= 70) return { id: 'legendary', label: 'Legendario', color: '#a855f7' };
    if (points >= 52) return { id: 'epic', label: 'Épico', color: '#ec4899' };
    if (points >= 35) return { id: 'rare', label: 'Raro', color: '#3b82f6' };
    if (points >= 22) return { id: 'uncommon', label: 'Poco común', color: '#10b981' };
    return { id: 'common', label: 'Común', color: '#94a3b8' };
}