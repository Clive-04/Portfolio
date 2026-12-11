/** Which stops the traveler has passed. `stops` are 0–1 positions down the route; a stop is reached when `progress >= stop`. */
export const reached = (progress: number, stops: number[]) => stops.map((s) => progress >= s)
