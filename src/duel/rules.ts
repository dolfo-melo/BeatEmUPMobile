export type RoundWinner='player'|'enemy'|'draw';
export const ROUND_SECONDS=60;
export const WIN_TARGET=2;
export function resolveRound(playerHp:number,enemyHp:number,timer:number):RoundWinner|null{
  if(playerHp>0&&enemyHp>0&&timer>0)return null;
  return playerHp===enemyHp?'draw':playerHp>enemyHp?'player':'enemy';
}
