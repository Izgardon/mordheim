import { createContext, useContext } from "react";

const NONE: ReadonlySet<string> = new Set();

/**
 * The models going down this moment, by mark key (`useStrikes`' `falling`): each card keeps its
 * stat line until its strike ends, so the line can crack before the card settles out of action.
 */
export const StrikeFalling = createContext<ReadonlySet<string>>(NONE);

export const useStrikeFalling = () => useContext(StrikeFalling);
