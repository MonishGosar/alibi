export function randomRate(population: number, hits: number, budget: number): number {
    if (population <= 0 || hits <= 0 || budget <= 0) {
        return 0;
    }

    if (budget > population - hits) {
        return 1;
    }

    let miss = 1;
    for (let i = 0; i < budget; i++) {
        miss *= (population - hits - i) / (population - i);
    }

    return 1 - miss;
}
