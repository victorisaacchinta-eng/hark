// Who may do what on a carol round. Evaluated by Cedar on every write.
//
// Principals are phones (Hark::Phone), identified by a random id the
// browser keeps. A phone becomes the round's lead by opening the lead link,
// which carries a secret key; the server then lists the round in leadOf.

// Only the choir lead moves the round along: arrive, done, skip, put back.
@id("lead-moves-the-round")
permit (
  principal is Hark::Phone,
  action == Hark::Action::"MoveRound",
  resource is Hark::Stop
)
when { principal.leadOf.contains(resource.round) };

// A family answers for one home only: the first phone to answer claims it,
// and after that nobody else can answer for that home.
@id("family-answers-for-own-home")
permit (
  principal is Hark::Phone,
  action == Hark::Action::"Reply",
  resource is Hark::Stop
)
when { resource.claimedBy == "" || resource.claimedBy == principal.phone };

// Once the choir has sung at a home, its answer is history.
@id("no-replies-after-singing")
forbid (
  principal,
  action == Hark::Action::"Reply",
  resource is Hark::Stop
)
when { resource.state == "sung" || resource.state == "singing" };
