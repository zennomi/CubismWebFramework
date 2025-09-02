/**
 * Copyright(c) Live2D Inc. All rights reserved.
 *
 * Use of this source code is governed by the Live2D Open Software license
 * that can be found at https://www.live2d.com/eula/live2d-open-software-license-agreement_en.html.
 */


import { ACubismMotion } from './acubismmotion';
import { CubismMotionQueueEntry } from './cubismmotionqueueentry';
import {
    CubismMotionQueueEntryHandle,
    CubismMotionQueueManager,
    InvalidMotionQueueEntryHandleValue
} from './cubismmotionqueuemanager';

export class CubismExpressionMotionManager extends CubismMotionQueueManager {
    _currentMotion: CubismMotionQueueEntry | null = null;
    _overlappingMotions: CubismMotionQueueEntry[] = [];

    constructor() {
        super();
    }

    public startExpression(
        expression: ACubismMotion,
        overlapping: boolean
    ): CubismMotionQueueEntryHandle {
        if (expression == null) {
            return InvalidMotionQueueEntryHandleValue;
        }

        let motionQueueEntry: CubismMotionQueueEntry;

        // Set end flag if motion already exists
        for (let i = 0; i < this._motions.length; ++i) {
            motionQueueEntry = this._motions[i];
            // skip fade out motion if
            // - it is null
            // - it is overlapping motion
            // - it is the current motion and we are overlapping
            if (motionQueueEntry == null || this._overlappingMotions.includes(motionQueueEntry) || (motionQueueEntry === this._currentMotion && overlapping)) {
                continue;
            }

            motionQueueEntry.setFadeOut(motionQueueEntry._motion.getFadeOutTime()); // Set fade out
        }

        motionQueueEntry = new CubismMotionQueueEntry(); // Discard at end
        motionQueueEntry._autoDelete = false;
        motionQueueEntry._motion = expression;

        this._motions.push(motionQueueEntry);
        if (overlapping) {
            this._overlappingMotions.push(motionQueueEntry);
        } else {
            this._currentMotion = motionQueueEntry;
        }

        return motionQueueEntry._motionQueueEntryHandle;
    }


    /**
     * Fade out a specific motion by its handle
     * @param motionQueueEntryNumber Motion identification number
     * @return true if the motion was found and fade out was set, false otherwise
     */
    public fadeOutMotion(motionQueueEntryNumber: CubismMotionQueueEntryHandle): boolean {
        const motionQueueEntry = this.getCubismMotionQueueEntry(motionQueueEntryNumber);

        if (motionQueueEntry && !motionQueueEntry.isFinished()) {
            motionQueueEntry.setFadeOut(motionQueueEntry._motion.getFadeOutTime());
            return true;
        }

        return false;
    }
}