import type { Room } from "@soap/track-schema";
import { bathroom } from "./bathroom/plan";
import type { Plan } from "./kit/plan";
import { kitchen } from "./kitchen/plan";
import { office } from "./office/plan";

export const plans: Record<Room, Plan> = { bathroom, kitchen, office };
