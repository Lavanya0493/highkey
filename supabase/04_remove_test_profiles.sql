-- =====================================================================
-- HIGHKEY: REMOVE the demo people (run after Apple approves, before you press Release)
-- Deletes every account with an email ending in @test.highkey, plus their profiles,
-- likes, matches and messages. This also removes the review account's match and chat with Maya.
-- It does NOT delete the review account itself or your own account.
-- =====================================================================
delete from auth.users where email like '%@test.highkey';
select count(*) as demo_accounts_left from auth.users where email like '%@test.highkey';
