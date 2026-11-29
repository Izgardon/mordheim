import { createContext, useContext } from "react";

/**
 * A step whose Next was pressed is view only (William, 29 Nov 2026: "Aftermath 3 tabs should be
 * uneditable after clicking next ... just view only"): its cards show what was locked in, with no
 * dice to roll, no box to type in and no Undo. The Aftermath provides it per tab.
 */
export const AftermathReadOnly = createContext(false);

export const useAftermathReadOnly = () => useContext(AftermathReadOnly);
