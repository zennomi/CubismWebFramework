/**
 * Copyright(c) Live2D Inc. All rights reserved.
 *
 * Use of this source code is governed by the Live2D Open Software license
 * that can be found at https://www.live2d.com/eula/live2d-open-software-license-agreement_en.html.
 */

import { CubismModel } from '../model/cubismmodel';
import { ACubismMotion } from './acubismmotion';
import { CubismMotionQueueEntry } from './cubismmotionqueueentry';

/**
 * Motion playback management
 *
 * Management class for motion playback. Used to play subclasses of ACubismMotion such as CubismMotion.
 *
 * @note If another motion is StartMotion()ed during playback, it will smoothly transition to the new motion and interrupt the old motion.
 *       When motions are separated into expression motions, body motions, etc., and multiple motions are played simultaneously,
 *       use multiple CubismMotionQueueManager instances.
 */
export class CubismMotionQueueManager {
  /**
   * Constructor
   */
  public constructor() {
    this._userTimeSeconds = 0.0;
    this._eventCustomData = null;
    this._motions = [];
  }

  /**
   * Destructor
   */
  public release(): void {
    for (let i = 0; i < this._motions.length; ++i) {
      if (this._motions[i]) {
        this._motions[i].release();
      }
    }

    (this as Partial<this>)._motions = undefined;
  }

  /**
   * Start the specified motion
   *
   * Starts the specified motion. If a motion of the same type already exists, sets the end flag on the existing motion and starts fade out.
   *
   * @param   motion          Motion to start
   * @param   autoDelete      true if the motion instance should be deleted when playback ends
   * @param   userTimeSeconds Accumulated delta time value [seconds]
   * @return                  Returns the identification number of the started motion. Used as an argument for IsFinished() to determine if individual motions have ended. Returns "-1" when unable to start
   */
  public startMotion(
    motion: ACubismMotion,
    autoDelete: boolean,
    userTimeSeconds: number
  ): CubismMotionQueueEntryHandle {
    if (motion == null) {
      return InvalidMotionQueueEntryHandleValue;
    }

    let motionQueueEntry: CubismMotionQueueEntry;

    // Set end flag if motion already exists
    for (let i = 0; i < this._motions.length; ++i) {
      motionQueueEntry = this._motions[i];
      if (motionQueueEntry == null) {
        continue;
      }

      motionQueueEntry.setFadeOut(motionQueueEntry._motion.getFadeOutTime()); // Set fade out
    }

    motionQueueEntry = new CubismMotionQueueEntry(); // Discard at end
    motionQueueEntry._autoDelete = autoDelete;
    motionQueueEntry._motion = motion;

    this._motions.push(motionQueueEntry);

    return motionQueueEntry._motionQueueEntryHandle;
  }

  /**
   * Check if all motions have finished
   * @return true if all have finished
   * @return false if not finished
   */
  public isFinished(): boolean {
    // ------- Perform processing -------
    // Set end flag if motion already exists

    let i = 0;

    while (i < this._motions.length) {
      const motionQueueEntry: CubismMotionQueueEntry = this._motions[i];

      if (motionQueueEntry == null) {
        this._motions.splice(i, 1); // Delete
        continue;
      }

      const motion: ACubismMotion = motionQueueEntry._motion;

      if (motion == null) {
        motionQueueEntry.release();
        this._motions.splice(i, 1); // Delete
        continue;
      }

      // ----- Delete finished processing if any ------
      if (!motionQueueEntry.isFinished()) {
        return false;
      }

      i++;
    }

    return true;
  }

  /**
   * Check if the specified motion has finished
   * @param motionQueueEntryNumber Motion identification number
   * @return true if all have finished
   * @return false if not finished
   */
  public isFinishedByHandle(
    motionQueueEntryNumber: CubismMotionQueueEntryHandle
  ): boolean {
    // Set end flag if motion already exists
    for (let i = 0; i < this._motions.length; i++) {
      const motionQueueEntry: CubismMotionQueueEntry = this._motions[i];

      if (motionQueueEntry == null) {
        continue;
      }

      if (
        motionQueueEntry._motionQueueEntryHandle == motionQueueEntryNumber &&
        !motionQueueEntry.isFinished()
      ) {
        return false;
      }
    }

    return true;
  }

  /**
   * Stop all motions
   */
  public stopAllMotions(): void {
    // ------- Perform processing -------
    // Set end flag if motion already exists

    for (let i = 0; i < this._motions.length; i++) {
      const motionQueueEntry: CubismMotionQueueEntry = this._motions[i];

      if (motionQueueEntry != null) {
        // ----- Delete finished processing if any ------
        motionQueueEntry.release();
      }
    }

    this._motions = [];
  }

  /**
   * Get the specified CubismMotionQueueEntry

   * @param   motionQueueEntryNumber  Motion identification number
   * @return  Specified CubismMotionQueueEntry
   * @return  null    Not found
   */
  public getCubismMotionQueueEntry(
    motionQueueEntryNumber: any
  ): CubismMotionQueueEntry | undefined {
    //------- Perform processing -------
    return this._motions.find(
      (entry) =>
        entry != null && entry._motionQueueEntryHandle == motionQueueEntryNumber
    );
  }

  /**
   * Register callback to receive events
   *
   * @param callback Callback function
   * @param customData Data returned to callback
   */
  public setEventCallback(
    callback: CubismMotionEventFunction,
    customData: any = null
  ): void {
    this._eventCallBack = callback;
    this._eventCustomData = customData;
  }

  /**
   * Update motion and reflect parameter values to the model.
   *
   * @param   model           Target model
   * @param   userTimeSeconds Accumulated delta time value [seconds]
   * @return  true    Parameter values reflected to model
   * @return  false   No parameter values reflected to model (no motion changes)
   */
  public doUpdateMotion(model: CubismModel, userTimeSeconds: number): boolean {
    let updated = false;

    // ------- Perform processing --------
    // Set end flag if motion already exists

    let i = 0;

    while (i < this._motions.length) {
      const motionQueueEntry: CubismMotionQueueEntry = this._motions[i];

      if (motionQueueEntry == null) {
        this._motions.splice(i, 1); // Delete
        continue;
      }

      const motion: ACubismMotion = motionQueueEntry._motion;

      if (motion == null) {
        motionQueueEntry.release();
        this._motions.splice(i, 1); // Delete
        continue;
      }

      // ------ Reflect values ------
      motion.updateParameters(model, motionQueueEntry, userTimeSeconds);
      updated = true;

      // ------ Check user trigger events ----
      const firedList: string[] = motion.getFiredEvent(
        motionQueueEntry.getLastCheckEventSeconds() -
        motionQueueEntry.getStartTime(),
        userTimeSeconds - motionQueueEntry.getStartTime()
      );

      for (let i = 0; i < firedList.length; ++i) {
        this._eventCallBack(this, firedList[i], this._eventCustomData);
      }

      motionQueueEntry.setLastCheckEventSeconds(userTimeSeconds);

      // ------ Delete finished processing if any ------
      if (motionQueueEntry.isFinished()) {
        motionQueueEntry.release();
        this._motions.splice(i, 1); // Delete
      } else {
        if (motionQueueEntry.isTriggeredFadeOut()) {
          motionQueueEntry.startFadeOut(
            motionQueueEntry.getFadeOutSeconds(),
            userTimeSeconds
          );
        }
        i++;
      }
    }

    return updated;
  }

  _userTimeSeconds: number; // Accumulated delta time value [seconds]

  _motions: CubismMotionQueueEntry[]; // Motions
  _eventCallBack!: CubismMotionEventFunction; // Callback function
  _eventCustomData: any; // Data returned to callback
}

/**
 * Define event callback function
 *
 * Type information for functions that can be registered to event callbacks
 * @param caller        CubismMotionQueueManager that triggered the fired event
 * @param eventValue    String data of the fired event
 * @param customData    Data specified at registration time returned to callback
 */
export interface CubismMotionEventFunction {
  (caller: CubismMotionQueueManager, eventValue: string, customData: any): void;
}

/**
 * Motion identification number
 *
 * Definition of motion identification number
 */
export declare type CubismMotionQueueEntryHandle = any;
export const InvalidMotionQueueEntryHandleValue: CubismMotionQueueEntryHandle =
  -1;
