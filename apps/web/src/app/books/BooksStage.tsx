'use client';

/**
 * The Banned books page's hand on the map. A challenge report names a state and nothing finer, so
 * the map is the states themselves: each one shaded by how many titles carry a cited challenge
 * there, in the same steps as the tile grid it replaces. Pressing a state narrows the list to it
 * and the map closes in on it. The archive's own lights are out here; they are records, and a
 * ban is not one.
 *
 * The list's State menu and the ranked list do everything this does, so the map is an extra for
 * the hand and the eye, kept from readers. With no stage the page keeps its tile grid.
 */
import { StateShapes } from '../../components/night/StateShapes';
import { tileStep } from './books-steps';

export type BooksStageState = {
  readonly code: string;
  readonly name: string;
  readonly count: number;
  /** The list narrowed to this state. */
  readonly href: string;
};

export function BooksStage({
  states,
  current,
}: {
  readonly states: readonly BooksStageState[];
  /** The state the list is narrowed to, or `all`. */
  readonly current: string;
}) {
  const max = Math.max(1, ...states.map((state) => state.count));
  return (
    <StateShapes
      within=".ds-books"
      lightsOut
      states={states.map((state) => ({
        code: state.code,
        tip: `${state.name}, ${state.count.toLocaleString('en-US')} ${state.count === 1 ? 'title' : 'titles'}`,
        step: tileStep(state.count, max),
        href: state.href,
        chosen: state.code === current,
      }))}
    />
  );
}
