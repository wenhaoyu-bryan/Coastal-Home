import { ballGrain, walnutGrain, type Grain } from "./grain";
const grain: Grain = { wood: walnutGrain(), ball: ballGrain() };
const { surface, depth } = grain.ball;
self.postMessage(grain, {
  transfer: [grain.wood.data.buffer, surface.data.buffer, depth.data.buffer],
});
