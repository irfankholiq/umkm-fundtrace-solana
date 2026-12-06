<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- All fund data goes through `src/lib/data/` (pure actions + calc + mock blockchain adapter); UI never mutates state directly — so the mock store can be swapped for a real REST API / smart contract without UI changes.
- Dashboard pages live under `/app` (client-only, role-gated per role layout); actions re-check role in the data layer too.
- Ledger records hold only pseudonymous IDs, amounts, hashes and refs — never names or documents.
