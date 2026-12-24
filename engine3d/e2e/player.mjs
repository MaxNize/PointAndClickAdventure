// Spielfigur im großen Durchspieltest: auf dem Titel wählen wie ein Spieler und am Ende nachsehen, dass überall dieselbe spielt.
/** Ohne `player` bleibt die Wahl auf der Vorgabe. */
export async function choosePlayer(page, player) {
  if (player) await page.locator(`[data-testid=title-player-${player}]`).click({ timeout: 5000 });
}

/** Wahl, Inhalt des Kerns und genau ein sichtbarer Körper gehören zu `player`. Wer Vita spielt, trifft sie nicht als Gast. */
export async function checkPlayer(page, player) {
  if (!player) return;
  const who = await page.evaluate(() => { const { ctx, player: store } = window.__spiel.game, { content } = ctx.host.runtime; return { chosen: store.value, played: content.game.player, body: ctx.actor("player").root.children.filter((o) => o.visible).length, guest: ctx.actor("figur-vita", "foyer").root.visible }; });
  if (who.chosen !== player || who.played !== player || who.body !== 1 || (player === "vita" && who.guest)) throw new Error(`Falsche Spielfigur: ${JSON.stringify(who)}`);
}
