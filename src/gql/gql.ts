/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment ProfileFields on Profile {\n    id\n    playerName\n    friendCode\n    characterCreated\n    tutorialSeen\n    level\n    points\n    coins\n    xp\n    checkInCount\n    approvedHost\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n": typeof types.ProfileFieldsFragmentDoc,
    "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      isHelper\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": typeof types.MeDocument,
    "\n  mutation CreateCharacter(\n    $playerName: String!\n    $character: CharacterInput!\n    $favoriteGenres: [String!]!\n  ) {\n    createCharacter(\n      playerName: $playerName\n      character: $character\n      favoriteGenres: $favoriteGenres\n    ) {\n      ...ProfileFields\n    }\n  }\n": typeof types.CreateCharacterDocument,
    "\n  mutation FinishTutorial {\n    finishTutorial {\n      id\n      tutorialSeen\n    }\n  }\n": typeof types.FinishTutorialDocument,
    "\n  mutation UpdateCharacter($character: CharacterInput!) {\n    updateCharacter(character: $character) {\n      ...ProfileFields\n    }\n  }\n": typeof types.UpdateCharacterDocument,
    "\n  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {\n    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {\n      ...ProfileFields\n    }\n  }\n": typeof types.UpdateProfileDocument,
    "\n  mutation BuyItem($itemId: ID!) {\n    buyItem(itemId: $itemId) {\n      id\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": typeof types.BuyItemDocument,
    "\n  mutation EquipItem($itemId: ID!) {\n    equipItem(itemId: $itemId) {\n      ...ProfileFields\n    }\n  }\n": typeof types.EquipItemDocument,
    "\n  mutation UnequipItem($slot: ItemSlot!) {\n    unequipItem(slot: $slot) {\n      ...ProfileFields\n    }\n  }\n": typeof types.UnequipItemDocument,
    "\n  fragment EventFields on Event {\n    id\n    venueId\n    title\n    artistName\n    startsAt\n    doorsAt\n    endsAt\n    genres\n    priceMinCents\n    priceMaxCents\n    pwyc\n    ticketUrl\n    isFeatured\n    status\n    source\n    isGoing\n    goingCount\n    friendsGoing {\n      id\n      playerName\n      level\n      favoriteGenres\n      character {\n        outfit\n      }\n    }\n    isMine\n    canEdit\n    canDecide\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n    venue {\n      id\n      name\n      address\n      website\n      latitude\n      longitude\n      venueType\n    }\n  }\n": typeof types.EventFieldsFragmentDoc,
    "\n  query EventsToday {\n    eventsToday {\n      ...EventFields\n    }\n  }\n": typeof types.EventsTodayDocument,
    "\n  query UpcomingEvents {\n    upcomingEvents {\n      ...EventFields\n    }\n  }\n": typeof types.UpcomingEventsDocument,
    "\n  query EventsBetween($from: String!, $to: String!) {\n    eventsBetween(from: $from, to: $to) {\n      ...EventFields\n    }\n  }\n": typeof types.EventsBetweenDocument,
    "\n  query MyEvents {\n    myRsvpEvents {\n      ...EventFields\n    }\n    myCreatedEvents {\n      ...EventFields\n    }\n  }\n": typeof types.MyEventsDocument,
    "\n  query ArtistEvents($name: String!) {\n    artistEvents(name: $name) {\n      ...EventFields\n    }\n  }\n": typeof types.ArtistEventsDocument,
    "\n  query Event($id: ID!) {\n    event(id: $id) {\n      ...EventFields\n      description\n      bands\n      canManageLineup\n      ageLimit\n      capacity\n      rainPlan\n      rainNote\n      rainPlanOn\n      directions\n      oneOff\n      showCode\n      host {\n        id\n        name\n        approved\n      }\n      canRate\n      myRating\n      reportedByMe\n      spotsLeft\n      onWaitlist\n      waitlistCount\n      myTicket {\n        code\n        usedAt\n      }\n      access {\n        stepFree\n        washroom\n        seating\n        quiet\n        note\n      }\n      seriesDays {\n        eventId\n        day\n        cancelled\n      }\n      lineup {\n        ...LineupSlotFields\n      }\n    }\n  }\n": typeof types.EventDocument,
    "\n  mutation SetRsvp($eventId: ID!, $going: Boolean!) {\n    setRsvp(eventId: $eventId, going: $going) {\n      id\n      isGoing\n      goingCount\n    }\n  }\n": typeof types.SetRsvpDocument,
    "\n  mutation CreateEvent($input: EventInput!) {\n    createEvent(input: $input) {\n      ...EventFields\n      description\n    }\n  }\n": typeof types.CreateEventDocument,
    "\n  mutation UpdateEvent($id: ID!, $input: EventInput!) {\n    updateEvent(id: $id, input: $input) {\n      ...EventFields\n      description\n      bands\n    }\n  }\n": typeof types.UpdateEventDocument,
    "\n  mutation SetShowBands($eventId: ID!, $bands: [String!]!) {\n    setShowBands(eventId: $eventId, bands: $bands) {\n      id\n      artistName\n      bands\n    }\n  }\n": typeof types.SetShowBandsDocument,
    "\n  mutation CancelEvent($id: ID!, $reason: String) {\n    cancelEvent(id: $id, reason: $reason) {\n      id\n      status\n    }\n  }\n": typeof types.CancelEventDocument,
    "\n  mutation HideEvent($id: ID!) {\n    hideEvent(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.HideEventDocument,
    "\n  mutation UnpublishEvent($id: ID!) {\n    unpublishEvent(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.UnpublishEventDocument,
    "\n  mutation PublishEvent($id: ID!) {\n    publishEvent(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.PublishEventDocument,
    "\n  mutation RestoreEvent($id: ID!) {\n    restoreEvent(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.RestoreEventDocument,
    "\n  query AdminHiddenEvents {\n    adminHiddenEvents {\n      id\n      title\n      artistName\n      startsAt\n      venue {\n        id\n        name\n      }\n    }\n  }\n": typeof types.AdminHiddenEventsDocument,
    "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n      myCheckIns\n      showOnNow {\n        id\n        title\n      }\n      hidden\n      hasManager\n      managedByMe\n      canManage\n      ...VenueOwnerFields\n      myClaim {\n        id\n        status\n      }\n      myPlayRequest {\n        id\n        status\n      }\n      openSlots {\n        ...OpenSlotFields\n      }\n      upcomingEvents {\n        ...EventFields\n      }\n    }\n  }\n": typeof types.VenueDocument,
    "\n  fragment DailyQuestFields on DailyQuest {\n    id\n    cadence\n    icon\n    title\n    description\n    xp\n    goal\n    progress\n    completed\n  }\n": typeof types.DailyQuestFieldsFragmentDoc,
    "\n  fragment CheckInRewardFields on CheckInReward {\n    venueId\n    venueName\n    method\n    points\n    previousPoints\n    checkInCount\n    xp\n    previousXp\n    previousLevel\n    level\n    coinsEarned\n    me {\n      id\n      venuesCheckedInToday\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": typeof types.CheckInRewardFieldsFragmentDoc,
    "\n  mutation CheckInWithCode($code: String!) {\n    checkInWithCode(code: $code) {\n      ...CheckInRewardFields\n    }\n  }\n": typeof types.CheckInWithCodeDocument,
    "\n  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {\n    checkInByLocation(venueId: $venueId, location: $location) {\n      ...CheckInRewardFields\n    }\n  }\n": typeof types.CheckInByLocationDocument,
    "\n  query CheckedInToday {\n    me {\n      id\n      venuesCheckedInToday\n    }\n  }\n": typeof types.CheckedInTodayDocument,
    "\n  query DailyQuests {\n    me {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n        weekStreak\n      }\n    }\n  }\n": typeof types.DailyQuestsDocument,
    "\n  mutation ClaimQuest($questId: ID!) {\n    claimQuest(questId: $questId) {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n      }\n    }\n  }\n": typeof types.ClaimQuestDocument,
    "\n  fragment OpenSlotFields on OpenSlot {\n    id\n    title\n    date\n    genres\n    pay\n    description\n    status\n    appliedByMe\n  }\n": typeof types.OpenSlotFieldsFragmentDoc,
    "\n  fragment SubmissionFields on VenueSubmission {\n    id\n    venueType\n    name\n    description\n    address\n    latitude\n    longitude\n    eventDate\n    showCode\n    endDate\n    startTime\n    endTime\n    genre\n    admission\n    coverCents\n    ageLimit\n    rainPlan\n    rainNote\n    lineup {\n      day\n      bands\n    }\n    confirmedHouseRules\n    capacity\n    phone\n    website\n    instagram\n    facebook\n    socialLink\n    confirmedAdult\n    confirmedPermission\n    confirmedAt\n    status\n    reviewNote\n    createdAt\n    venueId\n    submitterName\n  }\n": typeof types.SubmissionFieldsFragmentDoc,
    "\n  query MySubmissions {\n    mySubmissions {\n      ...SubmissionFields\n    }\n  }\n": typeof types.MySubmissionsDocument,
    "\n  mutation SubmitVenue($input: VenueSubmissionInput!) {\n    submitVenue(input: $input) {\n      ...SubmissionFields\n    }\n  }\n": typeof types.SubmitVenueDocument,
    "\n  query MyHostSpots {\n    myHostSpots {\n      id\n      name\n      address\n      latitude\n      longitude\n      venueType\n    }\n  }\n": typeof types.MyHostSpotsDocument,
    "\n  mutation SwitchRainPlanOn($eventId: ID!) {\n    switchRainPlanOn(eventId: $eventId) {\n      id\n      status\n      rainPlanOn\n    }\n  }\n": typeof types.SwitchRainPlanOnDocument,
    "\n  mutation SetRsvpAllDays($eventId: ID!, $going: Boolean!) {\n    setRsvpAllDays(eventId: $eventId, going: $going)\n  }\n": typeof types.SetRsvpAllDaysDocument,
    "\n  query PlaceSearch($text: String!, $general: Boolean) {\n    placeSearch(text: $text, general: $general) {\n      label\n      latitude\n      longitude\n    }\n  }\n": typeof types.PlaceSearchDocument,
    "\n  query PlaceAt($latitude: Float!, $longitude: Float!, $general: Boolean) {\n    placeAt(latitude: $latitude, longitude: $longitude, general: $general) {\n      label\n      latitude\n      longitude\n    }\n  }\n": typeof types.PlaceAtDocument,
    "\n  mutation ClaimVenue($venueId: ID!, $input: VenueClaimInput!) {\n    claimVenue(venueId: $venueId, input: $input) {\n      id\n      status\n      venue {\n        id\n        myClaim {\n          id\n          status\n        }\n      }\n    }\n  }\n": typeof types.ClaimVenueDocument,
    "\n  mutation RequestToPlay($venueId: ID!, $input: PlayRequestInput!) {\n    requestToPlay(venueId: $venueId, input: $input) {\n      id\n      status\n    }\n  }\n": typeof types.RequestToPlayDocument,
    "\n  mutation ApplyToSlot($slotId: ID!, $input: SlotApplicationInput!) {\n    applyToSlot(slotId: $slotId, input: $input) {\n      ...OpenSlotFields\n    }\n  }\n": typeof types.ApplyToSlotDocument,
    "\n  fragment PlayRequestFields on PlayRequest {\n    id\n    artistName\n    genre\n    spotifyUrl\n    instagram\n    message\n    preferredDate\n    status\n    createdAt\n    playerName\n  }\n": typeof types.PlayRequestFieldsFragmentDoc,
    "\n  fragment ManagedSlotFields on OpenSlot {\n    ...OpenSlotFields\n    applications {\n      id\n      status\n      artistName\n      spotifyUrl\n      instagram\n      message\n      createdAt\n      playerName\n    }\n  }\n": typeof types.ManagedSlotFieldsFragmentDoc,
    "\n  query VenueDashboard($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      venueType\n      handle\n      hours\n      hoursOverride\n      canManage\n      playRequests {\n        ...PlayRequestFields\n      }\n      managedSlots {\n        ...ManagedSlotFields\n      }\n    }\n  }\n": typeof types.VenueDashboardDocument,
    "\n  mutation RespondToPlayRequest($id: ID!, $approve: Boolean!) {\n    respondToPlayRequest(id: $id, approve: $approve) {\n      ...PlayRequestFields\n    }\n  }\n": typeof types.RespondToPlayRequestDocument,
    "\n  mutation PostOpenSlot($venueId: ID!, $input: OpenSlotInput!) {\n    postOpenSlot(venueId: $venueId, input: $input) {\n      ...ManagedSlotFields\n    }\n  }\n": typeof types.PostOpenSlotDocument,
    "\n  mutation CloseOpenSlot($id: ID!, $filled: Boolean!) {\n    closeOpenSlot(id: $id, filled: $filled) {\n      ...ManagedSlotFields\n    }\n  }\n": typeof types.CloseOpenSlotDocument,
    "\n  mutation AcceptSlotApplication($id: ID!) {\n    acceptSlotApplication(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n": typeof types.AcceptSlotApplicationDocument,
    "\n  mutation DeclineSlotApplication($id: ID!) {\n    declineSlotApplication(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n": typeof types.DeclineSlotApplicationDocument,
    "\n  mutation ReopenOpenSlot($id: ID!) {\n    reopenOpenSlot(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n": typeof types.ReopenOpenSlotDocument,
    "\n  mutation SetVenueHours($venueId: ID!, $hours: String) {\n    setVenueHours(venueId: $venueId, hours: $hours) {\n      id\n      hours\n      hoursOverride\n    }\n  }\n": typeof types.SetVenueHoursDocument,
    "\n  query ManagedVenues {\n    managedVenues {\n      id\n      name\n      venueType\n    }\n  }\n": typeof types.ManagedVenuesDocument,
    "\n  query Admin {\n    adminStats {\n      venues\n      events\n      players\n      rsvps\n    }\n    pendingVenueSubmissions {\n      ...SubmissionFields\n    }\n    pendingVenueClaims {\n      id\n      role\n      contactName\n      contactEmail\n      contactPhone\n      claimantName\n      createdAt\n      venue {\n        id\n        name\n        address\n        venueType\n      }\n    }\n    pendingEvents {\n      ...EventFields\n    }\n    recentPlayerEvents {\n      ...EventFields\n    }\n    hiddenVenues {\n      id\n      name\n      address\n      venueType\n    }\n    venuesAwaitingRemoval {\n      id\n    }\n    pendingShowReports {\n      id\n      reason\n      note\n      createdAt\n      reporterName\n      event {\n        id\n        title\n        startsAt\n      }\n    }\n    hostsReadyForStamp {\n      id\n      name\n    }\n  }\n": typeof types.AdminDocument,
    "\n  mutation ReviewShowReport($id: ID!, $uphold: Boolean!, $serious: Boolean) {\n    reviewShowReport(id: $id, uphold: $uphold, serious: $serious)\n  }\n": typeof types.ReviewShowReportDocument,
    "\n  mutation GiveHostStamp($userId: ID!) {\n    giveHostStamp(userId: $userId)\n  }\n": typeof types.GiveHostStampDocument,
    "\n  mutation RateShow($eventId: ID!, $up: Boolean!) {\n    rateShow(eventId: $eventId, up: $up)\n  }\n": typeof types.RateShowDocument,
    "\n  mutation ReportShow($eventId: ID!, $reason: String!, $note: String) {\n    reportShow(eventId: $eventId, reason: $reason, note: $note)\n  }\n": typeof types.ReportShowDocument,
    "\n  query MyHostRecord {\n    myHostRecord {\n      level\n      goodShows\n      people\n      ups\n      downs\n      readyForStamp\n    }\n  }\n": typeof types.MyHostRecordDocument,
    "\n  mutation ReviewVenueSubmission(\n    $id: ID!\n    $approve: Boolean!\n    $makeManager: Boolean\n    $note: String\n  ) {\n    reviewVenueSubmission(id: $id, approve: $approve, makeManager: $makeManager, note: $note) {\n      id\n      status\n      venueId\n    }\n  }\n": typeof types.ReviewVenueSubmissionDocument,
    "\n  mutation ReviewVenueClaim($id: ID!, $approve: Boolean!, $note: String) {\n    reviewVenueClaim(id: $id, approve: $approve, note: $note) {\n      id\n      status\n    }\n  }\n": typeof types.ReviewVenueClaimDocument,
    "\n  mutation ApproveEvent($id: ID!) {\n    approveEvent(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.ApproveEventDocument,
    "\n  mutation SetVenueHidden($venueId: ID!, $hidden: Boolean!) {\n    setVenueHidden(venueId: $venueId, hidden: $hidden) {\n      id\n      hidden\n    }\n  }\n": typeof types.SetVenueHiddenDocument,
    "\n  fragment VenueOwnerFields on Venue {\n    owner {\n      id\n      playerName\n      level\n      favoriteGenres\n      character {\n        outfit\n      }\n    }\n    ownerAccount {\n      username\n      email\n      lastActiveAt\n    }\n    pendingManagerInvite {\n      id\n      createdAt\n      to {\n        id\n        playerName\n      }\n      toAccount {\n        username\n        email\n      }\n    }\n  }\n": typeof types.VenueOwnerFieldsFragmentDoc,
    "\n  query AdminVenueOwners($search: String) {\n    adminVenueOwners(search: $search) {\n      id\n      name\n      address\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n": typeof types.AdminVenueOwnersDocument,
    "\n  query VenuesAwaitingRemoval {\n    venuesAwaitingRemoval {\n      id\n      name\n      address\n      pendingRemoval {\n        requestedAt\n        deadline\n        overdue\n        formerUsername\n        formerEmail\n        addedByPlayer\n      }\n      ...VenueOwnerFields\n    }\n  }\n": typeof types.VenuesAwaitingRemovalDocument,
    "\n  mutation KeepVenue($venueId: ID!) {\n    keepVenue(venueId: $venueId) {\n      id\n      hidden\n    }\n  }\n": typeof types.KeepVenueDocument,
    "\n  mutation DeleteVenue($venueId: ID!) {\n    deleteVenue(venueId: $venueId)\n  }\n": typeof types.DeleteVenueDocument,
    "\n  mutation InviteVenueManager($venueId: ID!, $who: String!) {\n    inviteVenueManager(venueId: $venueId, who: $who) {\n      id\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n": typeof types.InviteVenueManagerDocument,
    "\n  mutation CancelVenueManagerInvite($venueId: ID!) {\n    cancelVenueManagerInvite(venueId: $venueId) {\n      id\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n": typeof types.CancelVenueManagerInviteDocument,
    "\n  mutation RemoveVenueManager($venueId: ID!) {\n    removeVenueManager(venueId: $venueId) {\n      id\n      hasManager\n      managedByMe\n      ...VenueOwnerFields\n    }\n  }\n": typeof types.RemoveVenueManagerDocument,
    "\n  query InboxUnread {\n    inboxUnread\n    latestNotice {\n      id\n      kind\n      title\n      body\n      link\n      createdAt\n    }\n  }\n": typeof types.InboxUnreadDocument,
    "\n  query Inbox {\n    inboxUnread\n    showRequests {\n      id\n      title\n      startsAt\n      doorsAt\n      endsAt\n      genres\n      priceMinCents\n      venue {\n        id\n        name\n      }\n      organiser {\n        id\n        playerName\n      }\n    }\n    myLineupInvites {\n      id\n      artist {\n        id\n        name\n      }\n      event {\n        id\n        title\n        startsAt\n        priceMinCents\n        pwyc\n        venue {\n          id\n          name\n        }\n      }\n    }\n    myLineupRequests {\n      id\n      artist {\n        id\n        name\n        genre\n      }\n      event {\n        id\n        title\n        startsAt\n      }\n    }\n    friendRequests {\n      id\n      from {\n        id\n        playerName\n        level\n      }\n    }\n    myVenuePlayRequests {\n      ...PlayRequestFields\n      venue {\n        id\n        name\n      }\n    }\n    venueManagerInvites {\n      id\n      createdAt\n      venue {\n        id\n        name\n        address\n      }\n    }\n    notifications {\n      id\n      kind\n      title\n      body\n      link\n      read\n      createdAt\n    }\n  }\n": typeof types.InboxDocument,
    "\n  mutation MarkInboxRead {\n    markInboxRead\n  }\n": typeof types.MarkInboxReadDocument,
    "\n  mutation RespondToVenueManagerInvite($id: ID!, $accept: Boolean!) {\n    respondToVenueManagerInvite(id: $id, accept: $accept) {\n      id\n    }\n  }\n": typeof types.RespondToVenueManagerInviteDocument,
    "\n  fragment PlayerFields on Player {\n    id\n    playerName\n    level\n    relation\n    achievements\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n": typeof types.PlayerFieldsFragmentDoc,
    "\n  query Friends {\n    friends {\n      ...PlayerFields\n      goingTo {\n        id\n        title\n        startsAt\n      }\n    }\n    friendRequests {\n      id\n      createdAt\n      from {\n        ...PlayerFields\n      }\n    }\n    sentFriendRequests {\n      id\n      createdAt\n      to {\n        ...PlayerFields\n      }\n    }\n  }\n": typeof types.FriendsDocument,
    "\n  query PlayerByFriendCode($code: String!) {\n    playerByFriendCode(code: $code) {\n      ...PlayerFields\n    }\n  }\n": typeof types.PlayerByFriendCodeDocument,
    "\n  query Player($id: ID!) {\n    player(id: $id) {\n      ...PlayerFields\n      goingTo {\n        ...EventFields\n      }\n    }\n  }\n": typeof types.PlayerDocument,
    "\n  mutation SendFriendRequest($code: String!) {\n    sendFriendRequest(code: $code) {\n      ...PlayerFields\n    }\n  }\n": typeof types.SendFriendRequestDocument,
    "\n  mutation RespondToFriendRequest($id: ID!, $accept: Boolean!) {\n    respondToFriendRequest(id: $id, accept: $accept)\n  }\n": typeof types.RespondToFriendRequestDocument,
    "\n  mutation CancelFriendRequest($id: ID!) {\n    cancelFriendRequest(id: $id)\n  }\n": typeof types.CancelFriendRequestDocument,
    "\n  mutation RemoveFriend($playerId: ID!) {\n    removeFriend(playerId: $playerId)\n  }\n": typeof types.RemoveFriendDocument,
    "\n  fragment BuskerPinFields on BuskerPin {\n    id\n    kind\n    name\n    genre\n    description\n    tipUrl\n    latitude\n    longitude\n    expiresAt\n    sightings\n    nearPlace\n    mine\n    spottedByMe\n  }\n": typeof types.BuskerPinFieldsFragmentDoc,
    "\n  query BuskerPins {\n    buskerPins {\n      ...BuskerPinFields\n    }\n  }\n": typeof types.BuskerPinsDocument,
    "\n  mutation GoLive($input: PerformingPinInput!) {\n    goLive(input: $input) {\n      ...BuskerPinFields\n    }\n  }\n": typeof types.GoLiveDocument,
    "\n  mutation SpotBusker($input: SpottedPinInput!) {\n    spotBusker(input: $input) {\n      addedToExisting\n      pin {\n        ...BuskerPinFields\n      }\n    }\n  }\n": typeof types.SpotBuskerDocument,
    "\n  mutation EndBuskerPin($id: ID!) {\n    endBuskerPin(id: $id)\n  }\n": typeof types.EndBuskerPinDocument,
    "\n  fragment ArtistFields on ArtistProfile {\n    id\n    name\n    handle\n    genre\n    bio\n    hidden\n    mine\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n  }\n": typeof types.ArtistFieldsFragmentDoc,
    "\n  fragment LineupSlotFields on LineupSlot {\n    id\n    status\n    position\n    setStartsAt\n    setMinutes\n    artist {\n      id\n      name\n      genre\n    }\n  }\n": typeof types.LineupSlotFieldsFragmentDoc,
    "\n  fragment LineupEventFields on Event {\n    id\n    title\n    startsAt\n    doorsAt\n    endsAt\n    priceMinCents\n    pwyc\n    canManageLineup\n    lineupChangesUnsent\n    inviteCode\n    venue {\n      id\n      name\n    }\n    lineup {\n      ...LineupSlotFields\n    }\n    lineupWaiting {\n      ...LineupSlotFields\n    }\n  }\n": typeof types.LineupEventFieldsFragmentDoc,
    "\n  query MyArtistProfile {\n    myArtistProfile {\n      ...ArtistFields\n      invites {\n        id\n        event {\n          ...EventFields\n        }\n      }\n      requests {\n        id\n        event {\n          ...EventFields\n        }\n      }\n      upcomingShows {\n        ...EventFields\n      }\n    }\n  }\n": typeof types.MyArtistProfileDocument,
    "\n  query ArtistProfile($id: ID!) {\n    artistProfile(id: $id) {\n      ...ArtistFields\n      followerCount\n      followedByMe\n      upcomingShows {\n        ...EventFields\n      }\n      pastShows {\n        ...EventFields\n      }\n      pastShowCount\n      venuesPlayed {\n        venueId\n        name\n        shows\n        lastAt\n      }\n    }\n  }\n": typeof types.ArtistProfileDocument,
    "\n  mutation FollowArtist($id: ID!) {\n    followArtist(id: $id) {\n      id\n      followerCount\n      followedByMe\n    }\n  }\n": typeof types.FollowArtistDocument,
    "\n  mutation UnfollowArtist($id: ID!) {\n    unfollowArtist(id: $id) {\n      id\n      followerCount\n      followedByMe\n    }\n  }\n": typeof types.UnfollowArtistDocument,
    "\n  query FollowedArtists {\n    followedArtists {\n      id\n      name\n      genre\n      hidden\n      upcomingShows {\n        id\n        title\n        startsAt\n        venue {\n          id\n          name\n        }\n      }\n    }\n  }\n": typeof types.FollowedArtistsDocument,
    "\n  query ArtistProfilesNamed($name: String!) {\n    artistProfilesNamed(name: $name) {\n      id\n      name\n      genre\n    }\n  }\n": typeof types.ArtistProfilesNamedDocument,
    "\n  query SearchArtists($text: String!) {\n    searchArtists(text: $text) {\n      id\n      name\n      genre\n      mine\n    }\n  }\n": typeof types.SearchArtistsDocument,
    "\n  query Lineup($id: ID!) {\n    event(id: $id) {\n      ...LineupEventFields\n    }\n    myArtistProfile {\n      id\n    }\n  }\n": typeof types.LineupDocument,
    "\n  query EventByInviteCode($code: String!) {\n    eventByInviteCode(code: $code) {\n      ...EventFields\n    }\n  }\n": typeof types.EventByInviteCodeDocument,
    "\n  query HiddenArtists {\n    hiddenArtists {\n      id\n      name\n      genre\n    }\n  }\n": typeof types.HiddenArtistsDocument,
    "\n  mutation SaveArtistProfile($input: ArtistProfileInput!) {\n    saveArtistProfile(input: $input) {\n      ...ArtistFields\n    }\n  }\n": typeof types.SaveArtistProfileDocument,
    "\n  mutation DeleteArtistProfile {\n    deleteArtistProfile\n  }\n": typeof types.DeleteArtistProfileDocument,
    "\n  mutation SetArtistHidden($id: ID!, $hidden: Boolean!) {\n    setArtistHidden(id: $id, hidden: $hidden) {\n      id\n      hidden\n    }\n  }\n": typeof types.SetArtistHiddenDocument,
    "\n  mutation NewEventInviteCode($eventId: ID!) {\n    newEventInviteCode(eventId: $eventId) {\n      id\n      inviteCode\n    }\n  }\n": typeof types.NewEventInviteCodeDocument,
    "\n  mutation InviteToLineup($eventId: ID!, $artistId: ID!) {\n    inviteToLineup(eventId: $eventId, artistId: $artistId) {\n      ...LineupEventFields\n    }\n  }\n": typeof types.InviteToLineupDocument,
    "\n  mutation AskToJoinLineup($code: String!) {\n    askToJoinLineup(code: $code) {\n      id\n      title\n    }\n  }\n": typeof types.AskToJoinLineupDocument,
    "\n  mutation RespondToLineupInvite($slotId: ID!, $accept: Boolean!) {\n    respondToLineupInvite(slotId: $slotId, accept: $accept)\n  }\n": typeof types.RespondToLineupInviteDocument,
    "\n  mutation ReviewLineupRequest($slotId: ID!, $approve: Boolean!) {\n    reviewLineupRequest(slotId: $slotId, approve: $approve) {\n      ...LineupEventFields\n    }\n  }\n": typeof types.ReviewLineupRequestDocument,
    "\n  mutation RemoveFromLineup($slotId: ID!) {\n    removeFromLineup(slotId: $slotId)\n  }\n": typeof types.RemoveFromLineupDocument,
    "\n  mutation MoveLineupSlot($slotId: ID!, $earlier: Boolean!) {\n    moveLineupSlot(slotId: $slotId, earlier: $earlier) {\n      ...LineupEventFields\n    }\n  }\n": typeof types.MoveLineupSlotDocument,
    "\n  mutation NotifyLineupChange($eventId: ID!) {\n    notifyLineupChange(eventId: $eventId) {\n      ...LineupEventFields\n    }\n  }\n": typeof types.NotifyLineupChangeDocument,
    "\n  mutation SetLineupSetTime($slotId: ID!, $startTime: String, $minutes: Int) {\n    setLineupSetTime(slotId: $slotId, startTime: $startTime, minutes: $minutes) {\n      ...LineupEventFields\n    }\n  }\n": typeof types.SetLineupSetTimeDocument,
    "\n  query Search($text: String, $genre: String) {\n    search(text: $text, genre: $genre) {\n      venues {\n        id\n        name\n        venueType\n        address\n      }\n      events {\n        ...EventFields\n      }\n      artists {\n        id\n        name\n        genre\n        followedByMe\n        upcomingShows {\n          id\n          startsAt\n          venue {\n            id\n            name\n          }\n        }\n      }\n    }\n  }\n": typeof types.SearchDocument,
    "\n  mutation RespondToShowRequest($id: ID!, $accept: Boolean!) {\n    respondToShowRequest(id: $id, accept: $accept) {\n      id\n      status\n      canDecide\n    }\n  }\n": typeof types.RespondToShowRequestDocument,
    "\n  query ShareLocation {\n    shareLocation\n  }\n": typeof types.ShareLocationDocument,
    "\n  query LocationSharing {\n    locationSharing {\n      on\n      until\n      audience\n      friendIds\n      viewers\n    }\n  }\n": typeof types.LocationSharingDocument,
    "\n  query FriendNames {\n    friends {\n      id\n      playerName\n    }\n  }\n": typeof types.FriendNamesDocument,
    "\n  mutation SetShareLocation($on: Boolean!, $minutes: Int) {\n    setShareLocation(on: $on, minutes: $minutes)\n  }\n": typeof types.SetShareLocationDocument,
    "\n  mutation SetLocationAudience($audience: LocationAudience!, $friendIds: [ID!]) {\n    setLocationAudience(audience: $audience, friendIds: $friendIds)\n  }\n": typeof types.SetLocationAudienceDocument,
    "\n  mutation UpdateSharedLocation($latitude: Float!, $longitude: Float!) {\n    updateSharedLocation(latitude: $latitude, longitude: $longitude)\n  }\n": typeof types.UpdateSharedLocationDocument,
    "\n  query SharedLocations {\n    sharedLocations {\n      latitude\n      longitude\n      updatedAt\n      player {\n        id\n        playerName\n      }\n    }\n  }\n": typeof types.SharedLocationsDocument,
    "\n  query StatSheet {\n    me {\n      id\n      profile {\n        id\n        stats {\n          since\n          gigs\n          venues\n          hours\n          genres {\n            genre\n            count\n          }\n          months {\n            month\n            count\n          }\n        }\n      }\n    }\n  }\n": typeof types.StatSheetDocument,
    "\n  query PlayerStats($id: ID!) {\n    player(id: $id) {\n      id\n      playerName\n      stats {\n        since\n        gigs\n        venues\n        hours\n        genres {\n          genre\n          count\n        }\n        months {\n          month\n          count\n        }\n      }\n    }\n  }\n": typeof types.PlayerStatsDocument,
    "\n  fragment SupportRequestFields on SupportRequest {\n    id\n    kind\n    status\n    message\n    adminNote\n    createdAt\n    updatedAt\n    venue {\n      id\n      name\n    }\n  }\n": typeof types.SupportRequestFieldsFragmentDoc,
    "\n  query MySupportRequests {\n    mySupportRequests {\n      ...SupportRequestFields\n    }\n  }\n": typeof types.MySupportRequestsDocument,
    "\n  query AdminSupportRequests {\n    supportRequests {\n      ...SupportRequestFields\n      from {\n        id\n        playerName\n      }\n      fromAccount {\n        username\n        email\n      }\n      venue {\n        id\n        name\n        owner {\n          id\n          playerName\n        }\n      }\n    }\n  }\n": typeof types.AdminSupportRequestsDocument,
    "\n  mutation SendSupportRequest($kind: SupportRequestKind!, $venueId: ID, $message: String!) {\n    sendSupportRequest(kind: $kind, venueId: $venueId, message: $message) {\n      ...SupportRequestFields\n    }\n  }\n": typeof types.SendSupportRequestDocument,
    "\n  mutation AnswerSupportRequest(\n    $id: ID!\n    $status: SupportRequestStatus!\n    $note: String\n    $giveVenueBack: Boolean\n  ) {\n    answerSupportRequest(id: $id, status: $status, note: $note, giveVenueBack: $giveVenueBack) {\n      ...SupportRequestFields\n    }\n  }\n": typeof types.AnswerSupportRequestDocument,
    "\n  query SupportVenue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n    }\n  }\n": typeof types.SupportVenueDocument,
    "\n  mutation JoinWaitlist($eventId: ID!, $join: Boolean!) {\n    joinWaitlist(eventId: $eventId, join: $join)\n  }\n": typeof types.JoinWaitlistDocument,
    "\n  query GuestList($eventId: ID!) {\n    guestList(eventId: $eventId) {\n      code\n      name\n      usedAt\n    }\n  }\n": typeof types.GuestListDocument,
    "\n  mutation AdmitGuests($eventId: ID!, $admits: [AdmitInput!]!) {\n    admitGuests(eventId: $eventId, admits: $admits) {\n      code\n      name\n      usedAt\n    }\n  }\n": typeof types.AdmitGuestsDocument,
    "\n  query HostShows($hostId: ID!) {\n    hostName(hostId: $hostId)\n    hostShows(hostId: $hostId) {\n      ...EventFields\n    }\n  }\n": typeof types.HostShowsDocument,
    "\n  query HandleProblem($name: String!) {\n    handleProblem(name: $name)\n  }\n": typeof types.HandleProblemDocument,
    "\n  query LinkPath($text: String!) {\n    linkPath(text: $text)\n  }\n": typeof types.LinkPathDocument,
    "\n  query MyHostHandle {\n    myHostHandle {\n      name\n      canHave\n    }\n  }\n": typeof types.MyHostHandleDocument,
    "\n  mutation SetHandle($kind: HandleKind!, $id: ID, $name: String) {\n    setHandle(kind: $kind, id: $id, name: $name)\n  }\n": typeof types.SetHandleDocument,
    "\n  fragment AdminHitFields on AdminHit {\n    kind\n    id\n    title\n    subtitle\n    flags\n  }\n": typeof types.AdminHitFieldsFragmentDoc,
    "\n  query AdminSearch($text: String!) {\n    adminSearch(text: $text) {\n      venues {\n        ...AdminHitFields\n      }\n      shows {\n        ...AdminHitFields\n      }\n      players {\n        ...AdminHitFields\n      }\n      bands {\n        ...AdminHitFields\n      }\n    }\n  }\n": typeof types.AdminSearchDocument,
    "\n  query AdminRecord($kind: String!, $id: ID!) {\n    adminRecord(kind: $kind, id: $id) {\n      kind\n      id\n      title\n      subtitle\n      flags\n      publicPath\n      hidden\n      venueFields {\n        name\n        address\n        phone\n        website\n        instagram\n        latitude\n        longitude\n      }\n      log {\n        id\n        action\n        reason\n        by\n        at\n        changes\n        open\n      }\n      facts {\n        label\n        value\n        link {\n          kind\n          id\n        }\n      }\n      lists {\n        title\n        empty\n        items {\n          ...AdminHitFields\n        }\n      }\n    }\n  }\n": typeof types.AdminRecordDocument,
    "\n  query AdminLevel {\n    adminLevel\n  }\n": typeof types.AdminLevelDocument,
    "\n  query AdminOpenFlags {\n    adminOpenFlags {\n      id\n      reason\n      by\n      at\n      path\n    }\n  }\n": typeof types.AdminOpenFlagsDocument,
    "\n  mutation AdminSetHidden($kind: String!, $id: ID!, $hidden: Boolean!, $reason: String!) {\n    adminSetHidden(kind: $kind, id: $id, hidden: $hidden, reason: $reason)\n  }\n": typeof types.AdminSetHiddenDocument,
    "\n  mutation AdminEditVenue(\n    $id: ID!\n    $reason: String!\n    $name: String\n    $address: String\n    $phone: String\n    $website: String\n    $instagram: String\n    $latitude: Float\n    $longitude: Float\n  ) {\n    adminEditVenue(\n      id: $id\n      reason: $reason\n      name: $name\n      address: $address\n      phone: $phone\n      website: $website\n      instagram: $instagram\n      latitude: $latitude\n      longitude: $longitude\n    )\n  }\n": typeof types.AdminEditVenueDocument,
    "\n  mutation AdminRenewVenue($id: ID!, $reason: String!) {\n    adminRenewVenue(id: $id, reason: $reason)\n  }\n": typeof types.AdminRenewVenueDocument,
    "\n  mutation AdminFlag($kind: String!, $id: ID!, $note: String!) {\n    adminFlag(kind: $kind, id: $id, note: $note)\n  }\n": typeof types.AdminFlagDocument,
    "\n  mutation AdminResolveFlag($id: ID!, $note: String!) {\n    adminResolveFlag(id: $id, note: $note)\n  }\n": typeof types.AdminResolveFlagDocument,
    "\n  mutation AdminRevealEmail($userId: ID!, $reason: String!) {\n    adminRevealEmail(userId: $userId, reason: $reason)\n  }\n": typeof types.AdminRevealEmailDocument,
    "\n  mutation AdminDelete($kind: String!, $id: ID!, $reason: String!) {\n    adminDelete(kind: $kind, id: $id, reason: $reason)\n  }\n": typeof types.AdminDeleteDocument,
    "\n  mutation AdminRestore($kind: String!, $id: ID!, $reason: String!) {\n    adminRestore(kind: $kind, id: $id, reason: $reason)\n  }\n": typeof types.AdminRestoreDocument,
    "\n  mutation AdminDeleteForever($kind: String!, $id: ID!, $reason: String!) {\n    adminDeleteForever(kind: $kind, id: $id, reason: $reason)\n  }\n": typeof types.AdminDeleteForeverDocument,
    "\n  mutation AdminAdjustBalance($userId: ID!, $reason: String!, $gems: Boolean!, $amount: Int!) {\n    adminAdjustBalance(userId: $userId, reason: $reason, gems: $gems, amount: $amount)\n  }\n": typeof types.AdminAdjustBalanceDocument,
    "\n  mutation AdminSetHostStamp($userId: ID!, $reason: String!, $on: Boolean!) {\n    adminSetHostStamp(userId: $userId, reason: $reason, on: $on)\n  }\n": typeof types.AdminSetHostStampDocument,
    "\n  mutation AdminSetHelper($userId: ID!, $reason: String!, $on: Boolean!) {\n    adminSetHelper(userId: $userId, reason: $reason, on: $on)\n  }\n": typeof types.AdminSetHelperDocument,
    "\n  mutation AdminSignOutEverywhere($userId: ID!, $reason: String!) {\n    adminSignOutEverywhere(userId: $userId, reason: $reason)\n  }\n": typeof types.AdminSignOutEverywhereDocument,
    "\n  mutation AdminSuspend($userId: ID!, $reason: String!, $days: Int) {\n    adminSuspend(userId: $userId, reason: $reason, days: $days)\n  }\n": typeof types.AdminSuspendDocument,
    "\n  mutation AdminLiftSuspension($userId: ID!, $reason: String!) {\n    adminLiftSuspension(userId: $userId, reason: $reason)\n  }\n": typeof types.AdminLiftSuspensionDocument,
    "\n  query AdminDashboard {\n    adminDashboard {\n      waiting {\n        label\n        value\n        path\n      }\n      week {\n        label\n        value\n      }\n      cleanup {\n        label\n        value\n      }\n      helpers {\n        id\n        name\n        hides\n        flags\n      }\n      recent {\n        id\n        action\n        reason\n        by\n        at\n        what\n        path\n      }\n    }\n  }\n": typeof types.AdminDashboardDocument,
    "\n  mutation AdminRestoreAccount($userId: ID!, $reason: String!) {\n    adminRestoreAccount(userId: $userId, reason: $reason)\n  }\n": typeof types.AdminRestoreAccountDocument,
};
const documents: Documents = {
    "\n  fragment ProfileFields on Profile {\n    id\n    playerName\n    friendCode\n    characterCreated\n    tutorialSeen\n    level\n    points\n    coins\n    xp\n    checkInCount\n    approvedHost\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n": types.ProfileFieldsFragmentDoc,
    "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      isHelper\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": types.MeDocument,
    "\n  mutation CreateCharacter(\n    $playerName: String!\n    $character: CharacterInput!\n    $favoriteGenres: [String!]!\n  ) {\n    createCharacter(\n      playerName: $playerName\n      character: $character\n      favoriteGenres: $favoriteGenres\n    ) {\n      ...ProfileFields\n    }\n  }\n": types.CreateCharacterDocument,
    "\n  mutation FinishTutorial {\n    finishTutorial {\n      id\n      tutorialSeen\n    }\n  }\n": types.FinishTutorialDocument,
    "\n  mutation UpdateCharacter($character: CharacterInput!) {\n    updateCharacter(character: $character) {\n      ...ProfileFields\n    }\n  }\n": types.UpdateCharacterDocument,
    "\n  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {\n    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {\n      ...ProfileFields\n    }\n  }\n": types.UpdateProfileDocument,
    "\n  mutation BuyItem($itemId: ID!) {\n    buyItem(itemId: $itemId) {\n      id\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": types.BuyItemDocument,
    "\n  mutation EquipItem($itemId: ID!) {\n    equipItem(itemId: $itemId) {\n      ...ProfileFields\n    }\n  }\n": types.EquipItemDocument,
    "\n  mutation UnequipItem($slot: ItemSlot!) {\n    unequipItem(slot: $slot) {\n      ...ProfileFields\n    }\n  }\n": types.UnequipItemDocument,
    "\n  fragment EventFields on Event {\n    id\n    venueId\n    title\n    artistName\n    startsAt\n    doorsAt\n    endsAt\n    genres\n    priceMinCents\n    priceMaxCents\n    pwyc\n    ticketUrl\n    isFeatured\n    status\n    source\n    isGoing\n    goingCount\n    friendsGoing {\n      id\n      playerName\n      level\n      favoriteGenres\n      character {\n        outfit\n      }\n    }\n    isMine\n    canEdit\n    canDecide\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n    venue {\n      id\n      name\n      address\n      website\n      latitude\n      longitude\n      venueType\n    }\n  }\n": types.EventFieldsFragmentDoc,
    "\n  query EventsToday {\n    eventsToday {\n      ...EventFields\n    }\n  }\n": types.EventsTodayDocument,
    "\n  query UpcomingEvents {\n    upcomingEvents {\n      ...EventFields\n    }\n  }\n": types.UpcomingEventsDocument,
    "\n  query EventsBetween($from: String!, $to: String!) {\n    eventsBetween(from: $from, to: $to) {\n      ...EventFields\n    }\n  }\n": types.EventsBetweenDocument,
    "\n  query MyEvents {\n    myRsvpEvents {\n      ...EventFields\n    }\n    myCreatedEvents {\n      ...EventFields\n    }\n  }\n": types.MyEventsDocument,
    "\n  query ArtistEvents($name: String!) {\n    artistEvents(name: $name) {\n      ...EventFields\n    }\n  }\n": types.ArtistEventsDocument,
    "\n  query Event($id: ID!) {\n    event(id: $id) {\n      ...EventFields\n      description\n      bands\n      canManageLineup\n      ageLimit\n      capacity\n      rainPlan\n      rainNote\n      rainPlanOn\n      directions\n      oneOff\n      showCode\n      host {\n        id\n        name\n        approved\n      }\n      canRate\n      myRating\n      reportedByMe\n      spotsLeft\n      onWaitlist\n      waitlistCount\n      myTicket {\n        code\n        usedAt\n      }\n      access {\n        stepFree\n        washroom\n        seating\n        quiet\n        note\n      }\n      seriesDays {\n        eventId\n        day\n        cancelled\n      }\n      lineup {\n        ...LineupSlotFields\n      }\n    }\n  }\n": types.EventDocument,
    "\n  mutation SetRsvp($eventId: ID!, $going: Boolean!) {\n    setRsvp(eventId: $eventId, going: $going) {\n      id\n      isGoing\n      goingCount\n    }\n  }\n": types.SetRsvpDocument,
    "\n  mutation CreateEvent($input: EventInput!) {\n    createEvent(input: $input) {\n      ...EventFields\n      description\n    }\n  }\n": types.CreateEventDocument,
    "\n  mutation UpdateEvent($id: ID!, $input: EventInput!) {\n    updateEvent(id: $id, input: $input) {\n      ...EventFields\n      description\n      bands\n    }\n  }\n": types.UpdateEventDocument,
    "\n  mutation SetShowBands($eventId: ID!, $bands: [String!]!) {\n    setShowBands(eventId: $eventId, bands: $bands) {\n      id\n      artistName\n      bands\n    }\n  }\n": types.SetShowBandsDocument,
    "\n  mutation CancelEvent($id: ID!, $reason: String) {\n    cancelEvent(id: $id, reason: $reason) {\n      id\n      status\n    }\n  }\n": types.CancelEventDocument,
    "\n  mutation HideEvent($id: ID!) {\n    hideEvent(id: $id) {\n      id\n      status\n    }\n  }\n": types.HideEventDocument,
    "\n  mutation UnpublishEvent($id: ID!) {\n    unpublishEvent(id: $id) {\n      id\n      status\n    }\n  }\n": types.UnpublishEventDocument,
    "\n  mutation PublishEvent($id: ID!) {\n    publishEvent(id: $id) {\n      id\n      status\n    }\n  }\n": types.PublishEventDocument,
    "\n  mutation RestoreEvent($id: ID!) {\n    restoreEvent(id: $id) {\n      id\n      status\n    }\n  }\n": types.RestoreEventDocument,
    "\n  query AdminHiddenEvents {\n    adminHiddenEvents {\n      id\n      title\n      artistName\n      startsAt\n      venue {\n        id\n        name\n      }\n    }\n  }\n": types.AdminHiddenEventsDocument,
    "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n      myCheckIns\n      showOnNow {\n        id\n        title\n      }\n      hidden\n      hasManager\n      managedByMe\n      canManage\n      ...VenueOwnerFields\n      myClaim {\n        id\n        status\n      }\n      myPlayRequest {\n        id\n        status\n      }\n      openSlots {\n        ...OpenSlotFields\n      }\n      upcomingEvents {\n        ...EventFields\n      }\n    }\n  }\n": types.VenueDocument,
    "\n  fragment DailyQuestFields on DailyQuest {\n    id\n    cadence\n    icon\n    title\n    description\n    xp\n    goal\n    progress\n    completed\n  }\n": types.DailyQuestFieldsFragmentDoc,
    "\n  fragment CheckInRewardFields on CheckInReward {\n    venueId\n    venueName\n    method\n    points\n    previousPoints\n    checkInCount\n    xp\n    previousXp\n    previousLevel\n    level\n    coinsEarned\n    me {\n      id\n      venuesCheckedInToday\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": types.CheckInRewardFieldsFragmentDoc,
    "\n  mutation CheckInWithCode($code: String!) {\n    checkInWithCode(code: $code) {\n      ...CheckInRewardFields\n    }\n  }\n": types.CheckInWithCodeDocument,
    "\n  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {\n    checkInByLocation(venueId: $venueId, location: $location) {\n      ...CheckInRewardFields\n    }\n  }\n": types.CheckInByLocationDocument,
    "\n  query CheckedInToday {\n    me {\n      id\n      venuesCheckedInToday\n    }\n  }\n": types.CheckedInTodayDocument,
    "\n  query DailyQuests {\n    me {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n        weekStreak\n      }\n    }\n  }\n": types.DailyQuestsDocument,
    "\n  mutation ClaimQuest($questId: ID!) {\n    claimQuest(questId: $questId) {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n      }\n    }\n  }\n": types.ClaimQuestDocument,
    "\n  fragment OpenSlotFields on OpenSlot {\n    id\n    title\n    date\n    genres\n    pay\n    description\n    status\n    appliedByMe\n  }\n": types.OpenSlotFieldsFragmentDoc,
    "\n  fragment SubmissionFields on VenueSubmission {\n    id\n    venueType\n    name\n    description\n    address\n    latitude\n    longitude\n    eventDate\n    showCode\n    endDate\n    startTime\n    endTime\n    genre\n    admission\n    coverCents\n    ageLimit\n    rainPlan\n    rainNote\n    lineup {\n      day\n      bands\n    }\n    confirmedHouseRules\n    capacity\n    phone\n    website\n    instagram\n    facebook\n    socialLink\n    confirmedAdult\n    confirmedPermission\n    confirmedAt\n    status\n    reviewNote\n    createdAt\n    venueId\n    submitterName\n  }\n": types.SubmissionFieldsFragmentDoc,
    "\n  query MySubmissions {\n    mySubmissions {\n      ...SubmissionFields\n    }\n  }\n": types.MySubmissionsDocument,
    "\n  mutation SubmitVenue($input: VenueSubmissionInput!) {\n    submitVenue(input: $input) {\n      ...SubmissionFields\n    }\n  }\n": types.SubmitVenueDocument,
    "\n  query MyHostSpots {\n    myHostSpots {\n      id\n      name\n      address\n      latitude\n      longitude\n      venueType\n    }\n  }\n": types.MyHostSpotsDocument,
    "\n  mutation SwitchRainPlanOn($eventId: ID!) {\n    switchRainPlanOn(eventId: $eventId) {\n      id\n      status\n      rainPlanOn\n    }\n  }\n": types.SwitchRainPlanOnDocument,
    "\n  mutation SetRsvpAllDays($eventId: ID!, $going: Boolean!) {\n    setRsvpAllDays(eventId: $eventId, going: $going)\n  }\n": types.SetRsvpAllDaysDocument,
    "\n  query PlaceSearch($text: String!, $general: Boolean) {\n    placeSearch(text: $text, general: $general) {\n      label\n      latitude\n      longitude\n    }\n  }\n": types.PlaceSearchDocument,
    "\n  query PlaceAt($latitude: Float!, $longitude: Float!, $general: Boolean) {\n    placeAt(latitude: $latitude, longitude: $longitude, general: $general) {\n      label\n      latitude\n      longitude\n    }\n  }\n": types.PlaceAtDocument,
    "\n  mutation ClaimVenue($venueId: ID!, $input: VenueClaimInput!) {\n    claimVenue(venueId: $venueId, input: $input) {\n      id\n      status\n      venue {\n        id\n        myClaim {\n          id\n          status\n        }\n      }\n    }\n  }\n": types.ClaimVenueDocument,
    "\n  mutation RequestToPlay($venueId: ID!, $input: PlayRequestInput!) {\n    requestToPlay(venueId: $venueId, input: $input) {\n      id\n      status\n    }\n  }\n": types.RequestToPlayDocument,
    "\n  mutation ApplyToSlot($slotId: ID!, $input: SlotApplicationInput!) {\n    applyToSlot(slotId: $slotId, input: $input) {\n      ...OpenSlotFields\n    }\n  }\n": types.ApplyToSlotDocument,
    "\n  fragment PlayRequestFields on PlayRequest {\n    id\n    artistName\n    genre\n    spotifyUrl\n    instagram\n    message\n    preferredDate\n    status\n    createdAt\n    playerName\n  }\n": types.PlayRequestFieldsFragmentDoc,
    "\n  fragment ManagedSlotFields on OpenSlot {\n    ...OpenSlotFields\n    applications {\n      id\n      status\n      artistName\n      spotifyUrl\n      instagram\n      message\n      createdAt\n      playerName\n    }\n  }\n": types.ManagedSlotFieldsFragmentDoc,
    "\n  query VenueDashboard($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      venueType\n      handle\n      hours\n      hoursOverride\n      canManage\n      playRequests {\n        ...PlayRequestFields\n      }\n      managedSlots {\n        ...ManagedSlotFields\n      }\n    }\n  }\n": types.VenueDashboardDocument,
    "\n  mutation RespondToPlayRequest($id: ID!, $approve: Boolean!) {\n    respondToPlayRequest(id: $id, approve: $approve) {\n      ...PlayRequestFields\n    }\n  }\n": types.RespondToPlayRequestDocument,
    "\n  mutation PostOpenSlot($venueId: ID!, $input: OpenSlotInput!) {\n    postOpenSlot(venueId: $venueId, input: $input) {\n      ...ManagedSlotFields\n    }\n  }\n": types.PostOpenSlotDocument,
    "\n  mutation CloseOpenSlot($id: ID!, $filled: Boolean!) {\n    closeOpenSlot(id: $id, filled: $filled) {\n      ...ManagedSlotFields\n    }\n  }\n": types.CloseOpenSlotDocument,
    "\n  mutation AcceptSlotApplication($id: ID!) {\n    acceptSlotApplication(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n": types.AcceptSlotApplicationDocument,
    "\n  mutation DeclineSlotApplication($id: ID!) {\n    declineSlotApplication(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n": types.DeclineSlotApplicationDocument,
    "\n  mutation ReopenOpenSlot($id: ID!) {\n    reopenOpenSlot(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n": types.ReopenOpenSlotDocument,
    "\n  mutation SetVenueHours($venueId: ID!, $hours: String) {\n    setVenueHours(venueId: $venueId, hours: $hours) {\n      id\n      hours\n      hoursOverride\n    }\n  }\n": types.SetVenueHoursDocument,
    "\n  query ManagedVenues {\n    managedVenues {\n      id\n      name\n      venueType\n    }\n  }\n": types.ManagedVenuesDocument,
    "\n  query Admin {\n    adminStats {\n      venues\n      events\n      players\n      rsvps\n    }\n    pendingVenueSubmissions {\n      ...SubmissionFields\n    }\n    pendingVenueClaims {\n      id\n      role\n      contactName\n      contactEmail\n      contactPhone\n      claimantName\n      createdAt\n      venue {\n        id\n        name\n        address\n        venueType\n      }\n    }\n    pendingEvents {\n      ...EventFields\n    }\n    recentPlayerEvents {\n      ...EventFields\n    }\n    hiddenVenues {\n      id\n      name\n      address\n      venueType\n    }\n    venuesAwaitingRemoval {\n      id\n    }\n    pendingShowReports {\n      id\n      reason\n      note\n      createdAt\n      reporterName\n      event {\n        id\n        title\n        startsAt\n      }\n    }\n    hostsReadyForStamp {\n      id\n      name\n    }\n  }\n": types.AdminDocument,
    "\n  mutation ReviewShowReport($id: ID!, $uphold: Boolean!, $serious: Boolean) {\n    reviewShowReport(id: $id, uphold: $uphold, serious: $serious)\n  }\n": types.ReviewShowReportDocument,
    "\n  mutation GiveHostStamp($userId: ID!) {\n    giveHostStamp(userId: $userId)\n  }\n": types.GiveHostStampDocument,
    "\n  mutation RateShow($eventId: ID!, $up: Boolean!) {\n    rateShow(eventId: $eventId, up: $up)\n  }\n": types.RateShowDocument,
    "\n  mutation ReportShow($eventId: ID!, $reason: String!, $note: String) {\n    reportShow(eventId: $eventId, reason: $reason, note: $note)\n  }\n": types.ReportShowDocument,
    "\n  query MyHostRecord {\n    myHostRecord {\n      level\n      goodShows\n      people\n      ups\n      downs\n      readyForStamp\n    }\n  }\n": types.MyHostRecordDocument,
    "\n  mutation ReviewVenueSubmission(\n    $id: ID!\n    $approve: Boolean!\n    $makeManager: Boolean\n    $note: String\n  ) {\n    reviewVenueSubmission(id: $id, approve: $approve, makeManager: $makeManager, note: $note) {\n      id\n      status\n      venueId\n    }\n  }\n": types.ReviewVenueSubmissionDocument,
    "\n  mutation ReviewVenueClaim($id: ID!, $approve: Boolean!, $note: String) {\n    reviewVenueClaim(id: $id, approve: $approve, note: $note) {\n      id\n      status\n    }\n  }\n": types.ReviewVenueClaimDocument,
    "\n  mutation ApproveEvent($id: ID!) {\n    approveEvent(id: $id) {\n      id\n      status\n    }\n  }\n": types.ApproveEventDocument,
    "\n  mutation SetVenueHidden($venueId: ID!, $hidden: Boolean!) {\n    setVenueHidden(venueId: $venueId, hidden: $hidden) {\n      id\n      hidden\n    }\n  }\n": types.SetVenueHiddenDocument,
    "\n  fragment VenueOwnerFields on Venue {\n    owner {\n      id\n      playerName\n      level\n      favoriteGenres\n      character {\n        outfit\n      }\n    }\n    ownerAccount {\n      username\n      email\n      lastActiveAt\n    }\n    pendingManagerInvite {\n      id\n      createdAt\n      to {\n        id\n        playerName\n      }\n      toAccount {\n        username\n        email\n      }\n    }\n  }\n": types.VenueOwnerFieldsFragmentDoc,
    "\n  query AdminVenueOwners($search: String) {\n    adminVenueOwners(search: $search) {\n      id\n      name\n      address\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n": types.AdminVenueOwnersDocument,
    "\n  query VenuesAwaitingRemoval {\n    venuesAwaitingRemoval {\n      id\n      name\n      address\n      pendingRemoval {\n        requestedAt\n        deadline\n        overdue\n        formerUsername\n        formerEmail\n        addedByPlayer\n      }\n      ...VenueOwnerFields\n    }\n  }\n": types.VenuesAwaitingRemovalDocument,
    "\n  mutation KeepVenue($venueId: ID!) {\n    keepVenue(venueId: $venueId) {\n      id\n      hidden\n    }\n  }\n": types.KeepVenueDocument,
    "\n  mutation DeleteVenue($venueId: ID!) {\n    deleteVenue(venueId: $venueId)\n  }\n": types.DeleteVenueDocument,
    "\n  mutation InviteVenueManager($venueId: ID!, $who: String!) {\n    inviteVenueManager(venueId: $venueId, who: $who) {\n      id\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n": types.InviteVenueManagerDocument,
    "\n  mutation CancelVenueManagerInvite($venueId: ID!) {\n    cancelVenueManagerInvite(venueId: $venueId) {\n      id\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n": types.CancelVenueManagerInviteDocument,
    "\n  mutation RemoveVenueManager($venueId: ID!) {\n    removeVenueManager(venueId: $venueId) {\n      id\n      hasManager\n      managedByMe\n      ...VenueOwnerFields\n    }\n  }\n": types.RemoveVenueManagerDocument,
    "\n  query InboxUnread {\n    inboxUnread\n    latestNotice {\n      id\n      kind\n      title\n      body\n      link\n      createdAt\n    }\n  }\n": types.InboxUnreadDocument,
    "\n  query Inbox {\n    inboxUnread\n    showRequests {\n      id\n      title\n      startsAt\n      doorsAt\n      endsAt\n      genres\n      priceMinCents\n      venue {\n        id\n        name\n      }\n      organiser {\n        id\n        playerName\n      }\n    }\n    myLineupInvites {\n      id\n      artist {\n        id\n        name\n      }\n      event {\n        id\n        title\n        startsAt\n        priceMinCents\n        pwyc\n        venue {\n          id\n          name\n        }\n      }\n    }\n    myLineupRequests {\n      id\n      artist {\n        id\n        name\n        genre\n      }\n      event {\n        id\n        title\n        startsAt\n      }\n    }\n    friendRequests {\n      id\n      from {\n        id\n        playerName\n        level\n      }\n    }\n    myVenuePlayRequests {\n      ...PlayRequestFields\n      venue {\n        id\n        name\n      }\n    }\n    venueManagerInvites {\n      id\n      createdAt\n      venue {\n        id\n        name\n        address\n      }\n    }\n    notifications {\n      id\n      kind\n      title\n      body\n      link\n      read\n      createdAt\n    }\n  }\n": types.InboxDocument,
    "\n  mutation MarkInboxRead {\n    markInboxRead\n  }\n": types.MarkInboxReadDocument,
    "\n  mutation RespondToVenueManagerInvite($id: ID!, $accept: Boolean!) {\n    respondToVenueManagerInvite(id: $id, accept: $accept) {\n      id\n    }\n  }\n": types.RespondToVenueManagerInviteDocument,
    "\n  fragment PlayerFields on Player {\n    id\n    playerName\n    level\n    relation\n    achievements\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n": types.PlayerFieldsFragmentDoc,
    "\n  query Friends {\n    friends {\n      ...PlayerFields\n      goingTo {\n        id\n        title\n        startsAt\n      }\n    }\n    friendRequests {\n      id\n      createdAt\n      from {\n        ...PlayerFields\n      }\n    }\n    sentFriendRequests {\n      id\n      createdAt\n      to {\n        ...PlayerFields\n      }\n    }\n  }\n": types.FriendsDocument,
    "\n  query PlayerByFriendCode($code: String!) {\n    playerByFriendCode(code: $code) {\n      ...PlayerFields\n    }\n  }\n": types.PlayerByFriendCodeDocument,
    "\n  query Player($id: ID!) {\n    player(id: $id) {\n      ...PlayerFields\n      goingTo {\n        ...EventFields\n      }\n    }\n  }\n": types.PlayerDocument,
    "\n  mutation SendFriendRequest($code: String!) {\n    sendFriendRequest(code: $code) {\n      ...PlayerFields\n    }\n  }\n": types.SendFriendRequestDocument,
    "\n  mutation RespondToFriendRequest($id: ID!, $accept: Boolean!) {\n    respondToFriendRequest(id: $id, accept: $accept)\n  }\n": types.RespondToFriendRequestDocument,
    "\n  mutation CancelFriendRequest($id: ID!) {\n    cancelFriendRequest(id: $id)\n  }\n": types.CancelFriendRequestDocument,
    "\n  mutation RemoveFriend($playerId: ID!) {\n    removeFriend(playerId: $playerId)\n  }\n": types.RemoveFriendDocument,
    "\n  fragment BuskerPinFields on BuskerPin {\n    id\n    kind\n    name\n    genre\n    description\n    tipUrl\n    latitude\n    longitude\n    expiresAt\n    sightings\n    nearPlace\n    mine\n    spottedByMe\n  }\n": types.BuskerPinFieldsFragmentDoc,
    "\n  query BuskerPins {\n    buskerPins {\n      ...BuskerPinFields\n    }\n  }\n": types.BuskerPinsDocument,
    "\n  mutation GoLive($input: PerformingPinInput!) {\n    goLive(input: $input) {\n      ...BuskerPinFields\n    }\n  }\n": types.GoLiveDocument,
    "\n  mutation SpotBusker($input: SpottedPinInput!) {\n    spotBusker(input: $input) {\n      addedToExisting\n      pin {\n        ...BuskerPinFields\n      }\n    }\n  }\n": types.SpotBuskerDocument,
    "\n  mutation EndBuskerPin($id: ID!) {\n    endBuskerPin(id: $id)\n  }\n": types.EndBuskerPinDocument,
    "\n  fragment ArtistFields on ArtistProfile {\n    id\n    name\n    handle\n    genre\n    bio\n    hidden\n    mine\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n  }\n": types.ArtistFieldsFragmentDoc,
    "\n  fragment LineupSlotFields on LineupSlot {\n    id\n    status\n    position\n    setStartsAt\n    setMinutes\n    artist {\n      id\n      name\n      genre\n    }\n  }\n": types.LineupSlotFieldsFragmentDoc,
    "\n  fragment LineupEventFields on Event {\n    id\n    title\n    startsAt\n    doorsAt\n    endsAt\n    priceMinCents\n    pwyc\n    canManageLineup\n    lineupChangesUnsent\n    inviteCode\n    venue {\n      id\n      name\n    }\n    lineup {\n      ...LineupSlotFields\n    }\n    lineupWaiting {\n      ...LineupSlotFields\n    }\n  }\n": types.LineupEventFieldsFragmentDoc,
    "\n  query MyArtistProfile {\n    myArtistProfile {\n      ...ArtistFields\n      invites {\n        id\n        event {\n          ...EventFields\n        }\n      }\n      requests {\n        id\n        event {\n          ...EventFields\n        }\n      }\n      upcomingShows {\n        ...EventFields\n      }\n    }\n  }\n": types.MyArtistProfileDocument,
    "\n  query ArtistProfile($id: ID!) {\n    artistProfile(id: $id) {\n      ...ArtistFields\n      followerCount\n      followedByMe\n      upcomingShows {\n        ...EventFields\n      }\n      pastShows {\n        ...EventFields\n      }\n      pastShowCount\n      venuesPlayed {\n        venueId\n        name\n        shows\n        lastAt\n      }\n    }\n  }\n": types.ArtistProfileDocument,
    "\n  mutation FollowArtist($id: ID!) {\n    followArtist(id: $id) {\n      id\n      followerCount\n      followedByMe\n    }\n  }\n": types.FollowArtistDocument,
    "\n  mutation UnfollowArtist($id: ID!) {\n    unfollowArtist(id: $id) {\n      id\n      followerCount\n      followedByMe\n    }\n  }\n": types.UnfollowArtistDocument,
    "\n  query FollowedArtists {\n    followedArtists {\n      id\n      name\n      genre\n      hidden\n      upcomingShows {\n        id\n        title\n        startsAt\n        venue {\n          id\n          name\n        }\n      }\n    }\n  }\n": types.FollowedArtistsDocument,
    "\n  query ArtistProfilesNamed($name: String!) {\n    artistProfilesNamed(name: $name) {\n      id\n      name\n      genre\n    }\n  }\n": types.ArtistProfilesNamedDocument,
    "\n  query SearchArtists($text: String!) {\n    searchArtists(text: $text) {\n      id\n      name\n      genre\n      mine\n    }\n  }\n": types.SearchArtistsDocument,
    "\n  query Lineup($id: ID!) {\n    event(id: $id) {\n      ...LineupEventFields\n    }\n    myArtistProfile {\n      id\n    }\n  }\n": types.LineupDocument,
    "\n  query EventByInviteCode($code: String!) {\n    eventByInviteCode(code: $code) {\n      ...EventFields\n    }\n  }\n": types.EventByInviteCodeDocument,
    "\n  query HiddenArtists {\n    hiddenArtists {\n      id\n      name\n      genre\n    }\n  }\n": types.HiddenArtistsDocument,
    "\n  mutation SaveArtistProfile($input: ArtistProfileInput!) {\n    saveArtistProfile(input: $input) {\n      ...ArtistFields\n    }\n  }\n": types.SaveArtistProfileDocument,
    "\n  mutation DeleteArtistProfile {\n    deleteArtistProfile\n  }\n": types.DeleteArtistProfileDocument,
    "\n  mutation SetArtistHidden($id: ID!, $hidden: Boolean!) {\n    setArtistHidden(id: $id, hidden: $hidden) {\n      id\n      hidden\n    }\n  }\n": types.SetArtistHiddenDocument,
    "\n  mutation NewEventInviteCode($eventId: ID!) {\n    newEventInviteCode(eventId: $eventId) {\n      id\n      inviteCode\n    }\n  }\n": types.NewEventInviteCodeDocument,
    "\n  mutation InviteToLineup($eventId: ID!, $artistId: ID!) {\n    inviteToLineup(eventId: $eventId, artistId: $artistId) {\n      ...LineupEventFields\n    }\n  }\n": types.InviteToLineupDocument,
    "\n  mutation AskToJoinLineup($code: String!) {\n    askToJoinLineup(code: $code) {\n      id\n      title\n    }\n  }\n": types.AskToJoinLineupDocument,
    "\n  mutation RespondToLineupInvite($slotId: ID!, $accept: Boolean!) {\n    respondToLineupInvite(slotId: $slotId, accept: $accept)\n  }\n": types.RespondToLineupInviteDocument,
    "\n  mutation ReviewLineupRequest($slotId: ID!, $approve: Boolean!) {\n    reviewLineupRequest(slotId: $slotId, approve: $approve) {\n      ...LineupEventFields\n    }\n  }\n": types.ReviewLineupRequestDocument,
    "\n  mutation RemoveFromLineup($slotId: ID!) {\n    removeFromLineup(slotId: $slotId)\n  }\n": types.RemoveFromLineupDocument,
    "\n  mutation MoveLineupSlot($slotId: ID!, $earlier: Boolean!) {\n    moveLineupSlot(slotId: $slotId, earlier: $earlier) {\n      ...LineupEventFields\n    }\n  }\n": types.MoveLineupSlotDocument,
    "\n  mutation NotifyLineupChange($eventId: ID!) {\n    notifyLineupChange(eventId: $eventId) {\n      ...LineupEventFields\n    }\n  }\n": types.NotifyLineupChangeDocument,
    "\n  mutation SetLineupSetTime($slotId: ID!, $startTime: String, $minutes: Int) {\n    setLineupSetTime(slotId: $slotId, startTime: $startTime, minutes: $minutes) {\n      ...LineupEventFields\n    }\n  }\n": types.SetLineupSetTimeDocument,
    "\n  query Search($text: String, $genre: String) {\n    search(text: $text, genre: $genre) {\n      venues {\n        id\n        name\n        venueType\n        address\n      }\n      events {\n        ...EventFields\n      }\n      artists {\n        id\n        name\n        genre\n        followedByMe\n        upcomingShows {\n          id\n          startsAt\n          venue {\n            id\n            name\n          }\n        }\n      }\n    }\n  }\n": types.SearchDocument,
    "\n  mutation RespondToShowRequest($id: ID!, $accept: Boolean!) {\n    respondToShowRequest(id: $id, accept: $accept) {\n      id\n      status\n      canDecide\n    }\n  }\n": types.RespondToShowRequestDocument,
    "\n  query ShareLocation {\n    shareLocation\n  }\n": types.ShareLocationDocument,
    "\n  query LocationSharing {\n    locationSharing {\n      on\n      until\n      audience\n      friendIds\n      viewers\n    }\n  }\n": types.LocationSharingDocument,
    "\n  query FriendNames {\n    friends {\n      id\n      playerName\n    }\n  }\n": types.FriendNamesDocument,
    "\n  mutation SetShareLocation($on: Boolean!, $minutes: Int) {\n    setShareLocation(on: $on, minutes: $minutes)\n  }\n": types.SetShareLocationDocument,
    "\n  mutation SetLocationAudience($audience: LocationAudience!, $friendIds: [ID!]) {\n    setLocationAudience(audience: $audience, friendIds: $friendIds)\n  }\n": types.SetLocationAudienceDocument,
    "\n  mutation UpdateSharedLocation($latitude: Float!, $longitude: Float!) {\n    updateSharedLocation(latitude: $latitude, longitude: $longitude)\n  }\n": types.UpdateSharedLocationDocument,
    "\n  query SharedLocations {\n    sharedLocations {\n      latitude\n      longitude\n      updatedAt\n      player {\n        id\n        playerName\n      }\n    }\n  }\n": types.SharedLocationsDocument,
    "\n  query StatSheet {\n    me {\n      id\n      profile {\n        id\n        stats {\n          since\n          gigs\n          venues\n          hours\n          genres {\n            genre\n            count\n          }\n          months {\n            month\n            count\n          }\n        }\n      }\n    }\n  }\n": types.StatSheetDocument,
    "\n  query PlayerStats($id: ID!) {\n    player(id: $id) {\n      id\n      playerName\n      stats {\n        since\n        gigs\n        venues\n        hours\n        genres {\n          genre\n          count\n        }\n        months {\n          month\n          count\n        }\n      }\n    }\n  }\n": types.PlayerStatsDocument,
    "\n  fragment SupportRequestFields on SupportRequest {\n    id\n    kind\n    status\n    message\n    adminNote\n    createdAt\n    updatedAt\n    venue {\n      id\n      name\n    }\n  }\n": types.SupportRequestFieldsFragmentDoc,
    "\n  query MySupportRequests {\n    mySupportRequests {\n      ...SupportRequestFields\n    }\n  }\n": types.MySupportRequestsDocument,
    "\n  query AdminSupportRequests {\n    supportRequests {\n      ...SupportRequestFields\n      from {\n        id\n        playerName\n      }\n      fromAccount {\n        username\n        email\n      }\n      venue {\n        id\n        name\n        owner {\n          id\n          playerName\n        }\n      }\n    }\n  }\n": types.AdminSupportRequestsDocument,
    "\n  mutation SendSupportRequest($kind: SupportRequestKind!, $venueId: ID, $message: String!) {\n    sendSupportRequest(kind: $kind, venueId: $venueId, message: $message) {\n      ...SupportRequestFields\n    }\n  }\n": types.SendSupportRequestDocument,
    "\n  mutation AnswerSupportRequest(\n    $id: ID!\n    $status: SupportRequestStatus!\n    $note: String\n    $giveVenueBack: Boolean\n  ) {\n    answerSupportRequest(id: $id, status: $status, note: $note, giveVenueBack: $giveVenueBack) {\n      ...SupportRequestFields\n    }\n  }\n": types.AnswerSupportRequestDocument,
    "\n  query SupportVenue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n    }\n  }\n": types.SupportVenueDocument,
    "\n  mutation JoinWaitlist($eventId: ID!, $join: Boolean!) {\n    joinWaitlist(eventId: $eventId, join: $join)\n  }\n": types.JoinWaitlistDocument,
    "\n  query GuestList($eventId: ID!) {\n    guestList(eventId: $eventId) {\n      code\n      name\n      usedAt\n    }\n  }\n": types.GuestListDocument,
    "\n  mutation AdmitGuests($eventId: ID!, $admits: [AdmitInput!]!) {\n    admitGuests(eventId: $eventId, admits: $admits) {\n      code\n      name\n      usedAt\n    }\n  }\n": types.AdmitGuestsDocument,
    "\n  query HostShows($hostId: ID!) {\n    hostName(hostId: $hostId)\n    hostShows(hostId: $hostId) {\n      ...EventFields\n    }\n  }\n": types.HostShowsDocument,
    "\n  query HandleProblem($name: String!) {\n    handleProblem(name: $name)\n  }\n": types.HandleProblemDocument,
    "\n  query LinkPath($text: String!) {\n    linkPath(text: $text)\n  }\n": types.LinkPathDocument,
    "\n  query MyHostHandle {\n    myHostHandle {\n      name\n      canHave\n    }\n  }\n": types.MyHostHandleDocument,
    "\n  mutation SetHandle($kind: HandleKind!, $id: ID, $name: String) {\n    setHandle(kind: $kind, id: $id, name: $name)\n  }\n": types.SetHandleDocument,
    "\n  fragment AdminHitFields on AdminHit {\n    kind\n    id\n    title\n    subtitle\n    flags\n  }\n": types.AdminHitFieldsFragmentDoc,
    "\n  query AdminSearch($text: String!) {\n    adminSearch(text: $text) {\n      venues {\n        ...AdminHitFields\n      }\n      shows {\n        ...AdminHitFields\n      }\n      players {\n        ...AdminHitFields\n      }\n      bands {\n        ...AdminHitFields\n      }\n    }\n  }\n": types.AdminSearchDocument,
    "\n  query AdminRecord($kind: String!, $id: ID!) {\n    adminRecord(kind: $kind, id: $id) {\n      kind\n      id\n      title\n      subtitle\n      flags\n      publicPath\n      hidden\n      venueFields {\n        name\n        address\n        phone\n        website\n        instagram\n        latitude\n        longitude\n      }\n      log {\n        id\n        action\n        reason\n        by\n        at\n        changes\n        open\n      }\n      facts {\n        label\n        value\n        link {\n          kind\n          id\n        }\n      }\n      lists {\n        title\n        empty\n        items {\n          ...AdminHitFields\n        }\n      }\n    }\n  }\n": types.AdminRecordDocument,
    "\n  query AdminLevel {\n    adminLevel\n  }\n": types.AdminLevelDocument,
    "\n  query AdminOpenFlags {\n    adminOpenFlags {\n      id\n      reason\n      by\n      at\n      path\n    }\n  }\n": types.AdminOpenFlagsDocument,
    "\n  mutation AdminSetHidden($kind: String!, $id: ID!, $hidden: Boolean!, $reason: String!) {\n    adminSetHidden(kind: $kind, id: $id, hidden: $hidden, reason: $reason)\n  }\n": types.AdminSetHiddenDocument,
    "\n  mutation AdminEditVenue(\n    $id: ID!\n    $reason: String!\n    $name: String\n    $address: String\n    $phone: String\n    $website: String\n    $instagram: String\n    $latitude: Float\n    $longitude: Float\n  ) {\n    adminEditVenue(\n      id: $id\n      reason: $reason\n      name: $name\n      address: $address\n      phone: $phone\n      website: $website\n      instagram: $instagram\n      latitude: $latitude\n      longitude: $longitude\n    )\n  }\n": types.AdminEditVenueDocument,
    "\n  mutation AdminRenewVenue($id: ID!, $reason: String!) {\n    adminRenewVenue(id: $id, reason: $reason)\n  }\n": types.AdminRenewVenueDocument,
    "\n  mutation AdminFlag($kind: String!, $id: ID!, $note: String!) {\n    adminFlag(kind: $kind, id: $id, note: $note)\n  }\n": types.AdminFlagDocument,
    "\n  mutation AdminResolveFlag($id: ID!, $note: String!) {\n    adminResolveFlag(id: $id, note: $note)\n  }\n": types.AdminResolveFlagDocument,
    "\n  mutation AdminRevealEmail($userId: ID!, $reason: String!) {\n    adminRevealEmail(userId: $userId, reason: $reason)\n  }\n": types.AdminRevealEmailDocument,
    "\n  mutation AdminDelete($kind: String!, $id: ID!, $reason: String!) {\n    adminDelete(kind: $kind, id: $id, reason: $reason)\n  }\n": types.AdminDeleteDocument,
    "\n  mutation AdminRestore($kind: String!, $id: ID!, $reason: String!) {\n    adminRestore(kind: $kind, id: $id, reason: $reason)\n  }\n": types.AdminRestoreDocument,
    "\n  mutation AdminDeleteForever($kind: String!, $id: ID!, $reason: String!) {\n    adminDeleteForever(kind: $kind, id: $id, reason: $reason)\n  }\n": types.AdminDeleteForeverDocument,
    "\n  mutation AdminAdjustBalance($userId: ID!, $reason: String!, $gems: Boolean!, $amount: Int!) {\n    adminAdjustBalance(userId: $userId, reason: $reason, gems: $gems, amount: $amount)\n  }\n": types.AdminAdjustBalanceDocument,
    "\n  mutation AdminSetHostStamp($userId: ID!, $reason: String!, $on: Boolean!) {\n    adminSetHostStamp(userId: $userId, reason: $reason, on: $on)\n  }\n": types.AdminSetHostStampDocument,
    "\n  mutation AdminSetHelper($userId: ID!, $reason: String!, $on: Boolean!) {\n    adminSetHelper(userId: $userId, reason: $reason, on: $on)\n  }\n": types.AdminSetHelperDocument,
    "\n  mutation AdminSignOutEverywhere($userId: ID!, $reason: String!) {\n    adminSignOutEverywhere(userId: $userId, reason: $reason)\n  }\n": types.AdminSignOutEverywhereDocument,
    "\n  mutation AdminSuspend($userId: ID!, $reason: String!, $days: Int) {\n    adminSuspend(userId: $userId, reason: $reason, days: $days)\n  }\n": types.AdminSuspendDocument,
    "\n  mutation AdminLiftSuspension($userId: ID!, $reason: String!) {\n    adminLiftSuspension(userId: $userId, reason: $reason)\n  }\n": types.AdminLiftSuspensionDocument,
    "\n  query AdminDashboard {\n    adminDashboard {\n      waiting {\n        label\n        value\n        path\n      }\n      week {\n        label\n        value\n      }\n      cleanup {\n        label\n        value\n      }\n      helpers {\n        id\n        name\n        hides\n        flags\n      }\n      recent {\n        id\n        action\n        reason\n        by\n        at\n        what\n        path\n      }\n    }\n  }\n": types.AdminDashboardDocument,
    "\n  mutation AdminRestoreAccount($userId: ID!, $reason: String!) {\n    adminRestoreAccount(userId: $userId, reason: $reason)\n  }\n": types.AdminRestoreAccountDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ProfileFields on Profile {\n    id\n    playerName\n    friendCode\n    characterCreated\n    tutorialSeen\n    level\n    points\n    coins\n    xp\n    checkInCount\n    approvedHost\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n"): (typeof documents)["\n  fragment ProfileFields on Profile {\n    id\n    playerName\n    friendCode\n    characterCreated\n    tutorialSeen\n    level\n    points\n    coins\n    xp\n    checkInCount\n    approvedHost\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      isHelper\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      isHelper\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateCharacter(\n    $playerName: String!\n    $character: CharacterInput!\n    $favoriteGenres: [String!]!\n  ) {\n    createCharacter(\n      playerName: $playerName\n      character: $character\n      favoriteGenres: $favoriteGenres\n    ) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation CreateCharacter(\n    $playerName: String!\n    $character: CharacterInput!\n    $favoriteGenres: [String!]!\n  ) {\n    createCharacter(\n      playerName: $playerName\n      character: $character\n      favoriteGenres: $favoriteGenres\n    ) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation FinishTutorial {\n    finishTutorial {\n      id\n      tutorialSeen\n    }\n  }\n"): (typeof documents)["\n  mutation FinishTutorial {\n    finishTutorial {\n      id\n      tutorialSeen\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateCharacter($character: CharacterInput!) {\n    updateCharacter(character: $character) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateCharacter($character: CharacterInput!) {\n    updateCharacter(character: $character) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {\n    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {\n    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation BuyItem($itemId: ID!) {\n    buyItem(itemId: $itemId) {\n      id\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation BuyItem($itemId: ID!) {\n    buyItem(itemId: $itemId) {\n      id\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation EquipItem($itemId: ID!) {\n    equipItem(itemId: $itemId) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation EquipItem($itemId: ID!) {\n    equipItem(itemId: $itemId) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnequipItem($slot: ItemSlot!) {\n    unequipItem(slot: $slot) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation UnequipItem($slot: ItemSlot!) {\n    unequipItem(slot: $slot) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment EventFields on Event {\n    id\n    venueId\n    title\n    artistName\n    startsAt\n    doorsAt\n    endsAt\n    genres\n    priceMinCents\n    priceMaxCents\n    pwyc\n    ticketUrl\n    isFeatured\n    status\n    source\n    isGoing\n    goingCount\n    friendsGoing {\n      id\n      playerName\n      level\n      favoriteGenres\n      character {\n        outfit\n      }\n    }\n    isMine\n    canEdit\n    canDecide\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n    venue {\n      id\n      name\n      address\n      website\n      latitude\n      longitude\n      venueType\n    }\n  }\n"): (typeof documents)["\n  fragment EventFields on Event {\n    id\n    venueId\n    title\n    artistName\n    startsAt\n    doorsAt\n    endsAt\n    genres\n    priceMinCents\n    priceMaxCents\n    pwyc\n    ticketUrl\n    isFeatured\n    status\n    source\n    isGoing\n    goingCount\n    friendsGoing {\n      id\n      playerName\n      level\n      favoriteGenres\n      character {\n        outfit\n      }\n    }\n    isMine\n    canEdit\n    canDecide\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n    venue {\n      id\n      name\n      address\n      website\n      latitude\n      longitude\n      venueType\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query EventsToday {\n    eventsToday {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query EventsToday {\n    eventsToday {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query UpcomingEvents {\n    upcomingEvents {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query UpcomingEvents {\n    upcomingEvents {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query EventsBetween($from: String!, $to: String!) {\n    eventsBetween(from: $from, to: $to) {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query EventsBetween($from: String!, $to: String!) {\n    eventsBetween(from: $from, to: $to) {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyEvents {\n    myRsvpEvents {\n      ...EventFields\n    }\n    myCreatedEvents {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query MyEvents {\n    myRsvpEvents {\n      ...EventFields\n    }\n    myCreatedEvents {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ArtistEvents($name: String!) {\n    artistEvents(name: $name) {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query ArtistEvents($name: String!) {\n    artistEvents(name: $name) {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Event($id: ID!) {\n    event(id: $id) {\n      ...EventFields\n      description\n      bands\n      canManageLineup\n      ageLimit\n      capacity\n      rainPlan\n      rainNote\n      rainPlanOn\n      directions\n      oneOff\n      showCode\n      host {\n        id\n        name\n        approved\n      }\n      canRate\n      myRating\n      reportedByMe\n      spotsLeft\n      onWaitlist\n      waitlistCount\n      myTicket {\n        code\n        usedAt\n      }\n      access {\n        stepFree\n        washroom\n        seating\n        quiet\n        note\n      }\n      seriesDays {\n        eventId\n        day\n        cancelled\n      }\n      lineup {\n        ...LineupSlotFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Event($id: ID!) {\n    event(id: $id) {\n      ...EventFields\n      description\n      bands\n      canManageLineup\n      ageLimit\n      capacity\n      rainPlan\n      rainNote\n      rainPlanOn\n      directions\n      oneOff\n      showCode\n      host {\n        id\n        name\n        approved\n      }\n      canRate\n      myRating\n      reportedByMe\n      spotsLeft\n      onWaitlist\n      waitlistCount\n      myTicket {\n        code\n        usedAt\n      }\n      access {\n        stepFree\n        washroom\n        seating\n        quiet\n        note\n      }\n      seriesDays {\n        eventId\n        day\n        cancelled\n      }\n      lineup {\n        ...LineupSlotFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetRsvp($eventId: ID!, $going: Boolean!) {\n    setRsvp(eventId: $eventId, going: $going) {\n      id\n      isGoing\n      goingCount\n    }\n  }\n"): (typeof documents)["\n  mutation SetRsvp($eventId: ID!, $going: Boolean!) {\n    setRsvp(eventId: $eventId, going: $going) {\n      id\n      isGoing\n      goingCount\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateEvent($input: EventInput!) {\n    createEvent(input: $input) {\n      ...EventFields\n      description\n    }\n  }\n"): (typeof documents)["\n  mutation CreateEvent($input: EventInput!) {\n    createEvent(input: $input) {\n      ...EventFields\n      description\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateEvent($id: ID!, $input: EventInput!) {\n    updateEvent(id: $id, input: $input) {\n      ...EventFields\n      description\n      bands\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateEvent($id: ID!, $input: EventInput!) {\n    updateEvent(id: $id, input: $input) {\n      ...EventFields\n      description\n      bands\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetShowBands($eventId: ID!, $bands: [String!]!) {\n    setShowBands(eventId: $eventId, bands: $bands) {\n      id\n      artistName\n      bands\n    }\n  }\n"): (typeof documents)["\n  mutation SetShowBands($eventId: ID!, $bands: [String!]!) {\n    setShowBands(eventId: $eventId, bands: $bands) {\n      id\n      artistName\n      bands\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelEvent($id: ID!, $reason: String) {\n    cancelEvent(id: $id, reason: $reason) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation CancelEvent($id: ID!, $reason: String) {\n    cancelEvent(id: $id, reason: $reason) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation HideEvent($id: ID!) {\n    hideEvent(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation HideEvent($id: ID!) {\n    hideEvent(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnpublishEvent($id: ID!) {\n    unpublishEvent(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation UnpublishEvent($id: ID!) {\n    unpublishEvent(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation PublishEvent($id: ID!) {\n    publishEvent(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation PublishEvent($id: ID!) {\n    publishEvent(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RestoreEvent($id: ID!) {\n    restoreEvent(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation RestoreEvent($id: ID!) {\n    restoreEvent(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminHiddenEvents {\n    adminHiddenEvents {\n      id\n      title\n      artistName\n      startsAt\n      venue {\n        id\n        name\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminHiddenEvents {\n    adminHiddenEvents {\n      id\n      title\n      artistName\n      startsAt\n      venue {\n        id\n        name\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n      myCheckIns\n      showOnNow {\n        id\n        title\n      }\n      hidden\n      hasManager\n      managedByMe\n      canManage\n      ...VenueOwnerFields\n      myClaim {\n        id\n        status\n      }\n      myPlayRequest {\n        id\n        status\n      }\n      openSlots {\n        ...OpenSlotFields\n      }\n      upcomingEvents {\n        ...EventFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n      myCheckIns\n      showOnNow {\n        id\n        title\n      }\n      hidden\n      hasManager\n      managedByMe\n      canManage\n      ...VenueOwnerFields\n      myClaim {\n        id\n        status\n      }\n      myPlayRequest {\n        id\n        status\n      }\n      openSlots {\n        ...OpenSlotFields\n      }\n      upcomingEvents {\n        ...EventFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment DailyQuestFields on DailyQuest {\n    id\n    cadence\n    icon\n    title\n    description\n    xp\n    goal\n    progress\n    completed\n  }\n"): (typeof documents)["\n  fragment DailyQuestFields on DailyQuest {\n    id\n    cadence\n    icon\n    title\n    description\n    xp\n    goal\n    progress\n    completed\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment CheckInRewardFields on CheckInReward {\n    venueId\n    venueName\n    method\n    points\n    previousPoints\n    checkInCount\n    xp\n    previousXp\n    previousLevel\n    level\n    coinsEarned\n    me {\n      id\n      venuesCheckedInToday\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment CheckInRewardFields on CheckInReward {\n    venueId\n    venueName\n    method\n    points\n    previousPoints\n    checkInCount\n    xp\n    previousXp\n    previousLevel\n    level\n    coinsEarned\n    me {\n      id\n      venuesCheckedInToday\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CheckInWithCode($code: String!) {\n    checkInWithCode(code: $code) {\n      ...CheckInRewardFields\n    }\n  }\n"): (typeof documents)["\n  mutation CheckInWithCode($code: String!) {\n    checkInWithCode(code: $code) {\n      ...CheckInRewardFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {\n    checkInByLocation(venueId: $venueId, location: $location) {\n      ...CheckInRewardFields\n    }\n  }\n"): (typeof documents)["\n  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {\n    checkInByLocation(venueId: $venueId, location: $location) {\n      ...CheckInRewardFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query CheckedInToday {\n    me {\n      id\n      venuesCheckedInToday\n    }\n  }\n"): (typeof documents)["\n  query CheckedInToday {\n    me {\n      id\n      venuesCheckedInToday\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DailyQuests {\n    me {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n        weekStreak\n      }\n    }\n  }\n"): (typeof documents)["\n  query DailyQuests {\n    me {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n        weekStreak\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ClaimQuest($questId: ID!) {\n    claimQuest(questId: $questId) {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ClaimQuest($questId: ID!) {\n    claimQuest(questId: $questId) {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      weeklyQuests {\n        ...DailyQuestFields\n      }\n      monthlyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment OpenSlotFields on OpenSlot {\n    id\n    title\n    date\n    genres\n    pay\n    description\n    status\n    appliedByMe\n  }\n"): (typeof documents)["\n  fragment OpenSlotFields on OpenSlot {\n    id\n    title\n    date\n    genres\n    pay\n    description\n    status\n    appliedByMe\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment SubmissionFields on VenueSubmission {\n    id\n    venueType\n    name\n    description\n    address\n    latitude\n    longitude\n    eventDate\n    showCode\n    endDate\n    startTime\n    endTime\n    genre\n    admission\n    coverCents\n    ageLimit\n    rainPlan\n    rainNote\n    lineup {\n      day\n      bands\n    }\n    confirmedHouseRules\n    capacity\n    phone\n    website\n    instagram\n    facebook\n    socialLink\n    confirmedAdult\n    confirmedPermission\n    confirmedAt\n    status\n    reviewNote\n    createdAt\n    venueId\n    submitterName\n  }\n"): (typeof documents)["\n  fragment SubmissionFields on VenueSubmission {\n    id\n    venueType\n    name\n    description\n    address\n    latitude\n    longitude\n    eventDate\n    showCode\n    endDate\n    startTime\n    endTime\n    genre\n    admission\n    coverCents\n    ageLimit\n    rainPlan\n    rainNote\n    lineup {\n      day\n      bands\n    }\n    confirmedHouseRules\n    capacity\n    phone\n    website\n    instagram\n    facebook\n    socialLink\n    confirmedAdult\n    confirmedPermission\n    confirmedAt\n    status\n    reviewNote\n    createdAt\n    venueId\n    submitterName\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MySubmissions {\n    mySubmissions {\n      ...SubmissionFields\n    }\n  }\n"): (typeof documents)["\n  query MySubmissions {\n    mySubmissions {\n      ...SubmissionFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitVenue($input: VenueSubmissionInput!) {\n    submitVenue(input: $input) {\n      ...SubmissionFields\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitVenue($input: VenueSubmissionInput!) {\n    submitVenue(input: $input) {\n      ...SubmissionFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyHostSpots {\n    myHostSpots {\n      id\n      name\n      address\n      latitude\n      longitude\n      venueType\n    }\n  }\n"): (typeof documents)["\n  query MyHostSpots {\n    myHostSpots {\n      id\n      name\n      address\n      latitude\n      longitude\n      venueType\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SwitchRainPlanOn($eventId: ID!) {\n    switchRainPlanOn(eventId: $eventId) {\n      id\n      status\n      rainPlanOn\n    }\n  }\n"): (typeof documents)["\n  mutation SwitchRainPlanOn($eventId: ID!) {\n    switchRainPlanOn(eventId: $eventId) {\n      id\n      status\n      rainPlanOn\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetRsvpAllDays($eventId: ID!, $going: Boolean!) {\n    setRsvpAllDays(eventId: $eventId, going: $going)\n  }\n"): (typeof documents)["\n  mutation SetRsvpAllDays($eventId: ID!, $going: Boolean!) {\n    setRsvpAllDays(eventId: $eventId, going: $going)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PlaceSearch($text: String!, $general: Boolean) {\n    placeSearch(text: $text, general: $general) {\n      label\n      latitude\n      longitude\n    }\n  }\n"): (typeof documents)["\n  query PlaceSearch($text: String!, $general: Boolean) {\n    placeSearch(text: $text, general: $general) {\n      label\n      latitude\n      longitude\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PlaceAt($latitude: Float!, $longitude: Float!, $general: Boolean) {\n    placeAt(latitude: $latitude, longitude: $longitude, general: $general) {\n      label\n      latitude\n      longitude\n    }\n  }\n"): (typeof documents)["\n  query PlaceAt($latitude: Float!, $longitude: Float!, $general: Boolean) {\n    placeAt(latitude: $latitude, longitude: $longitude, general: $general) {\n      label\n      latitude\n      longitude\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ClaimVenue($venueId: ID!, $input: VenueClaimInput!) {\n    claimVenue(venueId: $venueId, input: $input) {\n      id\n      status\n      venue {\n        id\n        myClaim {\n          id\n          status\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ClaimVenue($venueId: ID!, $input: VenueClaimInput!) {\n    claimVenue(venueId: $venueId, input: $input) {\n      id\n      status\n      venue {\n        id\n        myClaim {\n          id\n          status\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestToPlay($venueId: ID!, $input: PlayRequestInput!) {\n    requestToPlay(venueId: $venueId, input: $input) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation RequestToPlay($venueId: ID!, $input: PlayRequestInput!) {\n    requestToPlay(venueId: $venueId, input: $input) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ApplyToSlot($slotId: ID!, $input: SlotApplicationInput!) {\n    applyToSlot(slotId: $slotId, input: $input) {\n      ...OpenSlotFields\n    }\n  }\n"): (typeof documents)["\n  mutation ApplyToSlot($slotId: ID!, $input: SlotApplicationInput!) {\n    applyToSlot(slotId: $slotId, input: $input) {\n      ...OpenSlotFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PlayRequestFields on PlayRequest {\n    id\n    artistName\n    genre\n    spotifyUrl\n    instagram\n    message\n    preferredDate\n    status\n    createdAt\n    playerName\n  }\n"): (typeof documents)["\n  fragment PlayRequestFields on PlayRequest {\n    id\n    artistName\n    genre\n    spotifyUrl\n    instagram\n    message\n    preferredDate\n    status\n    createdAt\n    playerName\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ManagedSlotFields on OpenSlot {\n    ...OpenSlotFields\n    applications {\n      id\n      status\n      artistName\n      spotifyUrl\n      instagram\n      message\n      createdAt\n      playerName\n    }\n  }\n"): (typeof documents)["\n  fragment ManagedSlotFields on OpenSlot {\n    ...OpenSlotFields\n    applications {\n      id\n      status\n      artistName\n      spotifyUrl\n      instagram\n      message\n      createdAt\n      playerName\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query VenueDashboard($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      venueType\n      handle\n      hours\n      hoursOverride\n      canManage\n      playRequests {\n        ...PlayRequestFields\n      }\n      managedSlots {\n        ...ManagedSlotFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query VenueDashboard($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      venueType\n      handle\n      hours\n      hoursOverride\n      canManage\n      playRequests {\n        ...PlayRequestFields\n      }\n      managedSlots {\n        ...ManagedSlotFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RespondToPlayRequest($id: ID!, $approve: Boolean!) {\n    respondToPlayRequest(id: $id, approve: $approve) {\n      ...PlayRequestFields\n    }\n  }\n"): (typeof documents)["\n  mutation RespondToPlayRequest($id: ID!, $approve: Boolean!) {\n    respondToPlayRequest(id: $id, approve: $approve) {\n      ...PlayRequestFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation PostOpenSlot($venueId: ID!, $input: OpenSlotInput!) {\n    postOpenSlot(venueId: $venueId, input: $input) {\n      ...ManagedSlotFields\n    }\n  }\n"): (typeof documents)["\n  mutation PostOpenSlot($venueId: ID!, $input: OpenSlotInput!) {\n    postOpenSlot(venueId: $venueId, input: $input) {\n      ...ManagedSlotFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CloseOpenSlot($id: ID!, $filled: Boolean!) {\n    closeOpenSlot(id: $id, filled: $filled) {\n      ...ManagedSlotFields\n    }\n  }\n"): (typeof documents)["\n  mutation CloseOpenSlot($id: ID!, $filled: Boolean!) {\n    closeOpenSlot(id: $id, filled: $filled) {\n      ...ManagedSlotFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AcceptSlotApplication($id: ID!) {\n    acceptSlotApplication(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n"): (typeof documents)["\n  mutation AcceptSlotApplication($id: ID!) {\n    acceptSlotApplication(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeclineSlotApplication($id: ID!) {\n    declineSlotApplication(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n"): (typeof documents)["\n  mutation DeclineSlotApplication($id: ID!) {\n    declineSlotApplication(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReopenOpenSlot($id: ID!) {\n    reopenOpenSlot(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n"): (typeof documents)["\n  mutation ReopenOpenSlot($id: ID!) {\n    reopenOpenSlot(id: $id) {\n      ...ManagedSlotFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetVenueHours($venueId: ID!, $hours: String) {\n    setVenueHours(venueId: $venueId, hours: $hours) {\n      id\n      hours\n      hoursOverride\n    }\n  }\n"): (typeof documents)["\n  mutation SetVenueHours($venueId: ID!, $hours: String) {\n    setVenueHours(venueId: $venueId, hours: $hours) {\n      id\n      hours\n      hoursOverride\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ManagedVenues {\n    managedVenues {\n      id\n      name\n      venueType\n    }\n  }\n"): (typeof documents)["\n  query ManagedVenues {\n    managedVenues {\n      id\n      name\n      venueType\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Admin {\n    adminStats {\n      venues\n      events\n      players\n      rsvps\n    }\n    pendingVenueSubmissions {\n      ...SubmissionFields\n    }\n    pendingVenueClaims {\n      id\n      role\n      contactName\n      contactEmail\n      contactPhone\n      claimantName\n      createdAt\n      venue {\n        id\n        name\n        address\n        venueType\n      }\n    }\n    pendingEvents {\n      ...EventFields\n    }\n    recentPlayerEvents {\n      ...EventFields\n    }\n    hiddenVenues {\n      id\n      name\n      address\n      venueType\n    }\n    venuesAwaitingRemoval {\n      id\n    }\n    pendingShowReports {\n      id\n      reason\n      note\n      createdAt\n      reporterName\n      event {\n        id\n        title\n        startsAt\n      }\n    }\n    hostsReadyForStamp {\n      id\n      name\n    }\n  }\n"): (typeof documents)["\n  query Admin {\n    adminStats {\n      venues\n      events\n      players\n      rsvps\n    }\n    pendingVenueSubmissions {\n      ...SubmissionFields\n    }\n    pendingVenueClaims {\n      id\n      role\n      contactName\n      contactEmail\n      contactPhone\n      claimantName\n      createdAt\n      venue {\n        id\n        name\n        address\n        venueType\n      }\n    }\n    pendingEvents {\n      ...EventFields\n    }\n    recentPlayerEvents {\n      ...EventFields\n    }\n    hiddenVenues {\n      id\n      name\n      address\n      venueType\n    }\n    venuesAwaitingRemoval {\n      id\n    }\n    pendingShowReports {\n      id\n      reason\n      note\n      createdAt\n      reporterName\n      event {\n        id\n        title\n        startsAt\n      }\n    }\n    hostsReadyForStamp {\n      id\n      name\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReviewShowReport($id: ID!, $uphold: Boolean!, $serious: Boolean) {\n    reviewShowReport(id: $id, uphold: $uphold, serious: $serious)\n  }\n"): (typeof documents)["\n  mutation ReviewShowReport($id: ID!, $uphold: Boolean!, $serious: Boolean) {\n    reviewShowReport(id: $id, uphold: $uphold, serious: $serious)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation GiveHostStamp($userId: ID!) {\n    giveHostStamp(userId: $userId)\n  }\n"): (typeof documents)["\n  mutation GiveHostStamp($userId: ID!) {\n    giveHostStamp(userId: $userId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RateShow($eventId: ID!, $up: Boolean!) {\n    rateShow(eventId: $eventId, up: $up)\n  }\n"): (typeof documents)["\n  mutation RateShow($eventId: ID!, $up: Boolean!) {\n    rateShow(eventId: $eventId, up: $up)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReportShow($eventId: ID!, $reason: String!, $note: String) {\n    reportShow(eventId: $eventId, reason: $reason, note: $note)\n  }\n"): (typeof documents)["\n  mutation ReportShow($eventId: ID!, $reason: String!, $note: String) {\n    reportShow(eventId: $eventId, reason: $reason, note: $note)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyHostRecord {\n    myHostRecord {\n      level\n      goodShows\n      people\n      ups\n      downs\n      readyForStamp\n    }\n  }\n"): (typeof documents)["\n  query MyHostRecord {\n    myHostRecord {\n      level\n      goodShows\n      people\n      ups\n      downs\n      readyForStamp\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReviewVenueSubmission(\n    $id: ID!\n    $approve: Boolean!\n    $makeManager: Boolean\n    $note: String\n  ) {\n    reviewVenueSubmission(id: $id, approve: $approve, makeManager: $makeManager, note: $note) {\n      id\n      status\n      venueId\n    }\n  }\n"): (typeof documents)["\n  mutation ReviewVenueSubmission(\n    $id: ID!\n    $approve: Boolean!\n    $makeManager: Boolean\n    $note: String\n  ) {\n    reviewVenueSubmission(id: $id, approve: $approve, makeManager: $makeManager, note: $note) {\n      id\n      status\n      venueId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReviewVenueClaim($id: ID!, $approve: Boolean!, $note: String) {\n    reviewVenueClaim(id: $id, approve: $approve, note: $note) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ReviewVenueClaim($id: ID!, $approve: Boolean!, $note: String) {\n    reviewVenueClaim(id: $id, approve: $approve, note: $note) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ApproveEvent($id: ID!) {\n    approveEvent(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ApproveEvent($id: ID!) {\n    approveEvent(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetVenueHidden($venueId: ID!, $hidden: Boolean!) {\n    setVenueHidden(venueId: $venueId, hidden: $hidden) {\n      id\n      hidden\n    }\n  }\n"): (typeof documents)["\n  mutation SetVenueHidden($venueId: ID!, $hidden: Boolean!) {\n    setVenueHidden(venueId: $venueId, hidden: $hidden) {\n      id\n      hidden\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment VenueOwnerFields on Venue {\n    owner {\n      id\n      playerName\n      level\n      favoriteGenres\n      character {\n        outfit\n      }\n    }\n    ownerAccount {\n      username\n      email\n      lastActiveAt\n    }\n    pendingManagerInvite {\n      id\n      createdAt\n      to {\n        id\n        playerName\n      }\n      toAccount {\n        username\n        email\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment VenueOwnerFields on Venue {\n    owner {\n      id\n      playerName\n      level\n      favoriteGenres\n      character {\n        outfit\n      }\n    }\n    ownerAccount {\n      username\n      email\n      lastActiveAt\n    }\n    pendingManagerInvite {\n      id\n      createdAt\n      to {\n        id\n        playerName\n      }\n      toAccount {\n        username\n        email\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminVenueOwners($search: String) {\n    adminVenueOwners(search: $search) {\n      id\n      name\n      address\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n"): (typeof documents)["\n  query AdminVenueOwners($search: String) {\n    adminVenueOwners(search: $search) {\n      id\n      name\n      address\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query VenuesAwaitingRemoval {\n    venuesAwaitingRemoval {\n      id\n      name\n      address\n      pendingRemoval {\n        requestedAt\n        deadline\n        overdue\n        formerUsername\n        formerEmail\n        addedByPlayer\n      }\n      ...VenueOwnerFields\n    }\n  }\n"): (typeof documents)["\n  query VenuesAwaitingRemoval {\n    venuesAwaitingRemoval {\n      id\n      name\n      address\n      pendingRemoval {\n        requestedAt\n        deadline\n        overdue\n        formerUsername\n        formerEmail\n        addedByPlayer\n      }\n      ...VenueOwnerFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation KeepVenue($venueId: ID!) {\n    keepVenue(venueId: $venueId) {\n      id\n      hidden\n    }\n  }\n"): (typeof documents)["\n  mutation KeepVenue($venueId: ID!) {\n    keepVenue(venueId: $venueId) {\n      id\n      hidden\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteVenue($venueId: ID!) {\n    deleteVenue(venueId: $venueId)\n  }\n"): (typeof documents)["\n  mutation DeleteVenue($venueId: ID!) {\n    deleteVenue(venueId: $venueId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation InviteVenueManager($venueId: ID!, $who: String!) {\n    inviteVenueManager(venueId: $venueId, who: $who) {\n      id\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n"): (typeof documents)["\n  mutation InviteVenueManager($venueId: ID!, $who: String!) {\n    inviteVenueManager(venueId: $venueId, who: $who) {\n      id\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelVenueManagerInvite($venueId: ID!) {\n    cancelVenueManagerInvite(venueId: $venueId) {\n      id\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n"): (typeof documents)["\n  mutation CancelVenueManagerInvite($venueId: ID!) {\n    cancelVenueManagerInvite(venueId: $venueId) {\n      id\n      hasManager\n      ...VenueOwnerFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveVenueManager($venueId: ID!) {\n    removeVenueManager(venueId: $venueId) {\n      id\n      hasManager\n      managedByMe\n      ...VenueOwnerFields\n    }\n  }\n"): (typeof documents)["\n  mutation RemoveVenueManager($venueId: ID!) {\n    removeVenueManager(venueId: $venueId) {\n      id\n      hasManager\n      managedByMe\n      ...VenueOwnerFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query InboxUnread {\n    inboxUnread\n    latestNotice {\n      id\n      kind\n      title\n      body\n      link\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  query InboxUnread {\n    inboxUnread\n    latestNotice {\n      id\n      kind\n      title\n      body\n      link\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Inbox {\n    inboxUnread\n    showRequests {\n      id\n      title\n      startsAt\n      doorsAt\n      endsAt\n      genres\n      priceMinCents\n      venue {\n        id\n        name\n      }\n      organiser {\n        id\n        playerName\n      }\n    }\n    myLineupInvites {\n      id\n      artist {\n        id\n        name\n      }\n      event {\n        id\n        title\n        startsAt\n        priceMinCents\n        pwyc\n        venue {\n          id\n          name\n        }\n      }\n    }\n    myLineupRequests {\n      id\n      artist {\n        id\n        name\n        genre\n      }\n      event {\n        id\n        title\n        startsAt\n      }\n    }\n    friendRequests {\n      id\n      from {\n        id\n        playerName\n        level\n      }\n    }\n    myVenuePlayRequests {\n      ...PlayRequestFields\n      venue {\n        id\n        name\n      }\n    }\n    venueManagerInvites {\n      id\n      createdAt\n      venue {\n        id\n        name\n        address\n      }\n    }\n    notifications {\n      id\n      kind\n      title\n      body\n      link\n      read\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  query Inbox {\n    inboxUnread\n    showRequests {\n      id\n      title\n      startsAt\n      doorsAt\n      endsAt\n      genres\n      priceMinCents\n      venue {\n        id\n        name\n      }\n      organiser {\n        id\n        playerName\n      }\n    }\n    myLineupInvites {\n      id\n      artist {\n        id\n        name\n      }\n      event {\n        id\n        title\n        startsAt\n        priceMinCents\n        pwyc\n        venue {\n          id\n          name\n        }\n      }\n    }\n    myLineupRequests {\n      id\n      artist {\n        id\n        name\n        genre\n      }\n      event {\n        id\n        title\n        startsAt\n      }\n    }\n    friendRequests {\n      id\n      from {\n        id\n        playerName\n        level\n      }\n    }\n    myVenuePlayRequests {\n      ...PlayRequestFields\n      venue {\n        id\n        name\n      }\n    }\n    venueManagerInvites {\n      id\n      createdAt\n      venue {\n        id\n        name\n        address\n      }\n    }\n    notifications {\n      id\n      kind\n      title\n      body\n      link\n      read\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MarkInboxRead {\n    markInboxRead\n  }\n"): (typeof documents)["\n  mutation MarkInboxRead {\n    markInboxRead\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RespondToVenueManagerInvite($id: ID!, $accept: Boolean!) {\n    respondToVenueManagerInvite(id: $id, accept: $accept) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation RespondToVenueManagerInvite($id: ID!, $accept: Boolean!) {\n    respondToVenueManagerInvite(id: $id, accept: $accept) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PlayerFields on Player {\n    id\n    playerName\n    level\n    relation\n    achievements\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n"): (typeof documents)["\n  fragment PlayerFields on Player {\n    id\n    playerName\n    level\n    relation\n    achievements\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Friends {\n    friends {\n      ...PlayerFields\n      goingTo {\n        id\n        title\n        startsAt\n      }\n    }\n    friendRequests {\n      id\n      createdAt\n      from {\n        ...PlayerFields\n      }\n    }\n    sentFriendRequests {\n      id\n      createdAt\n      to {\n        ...PlayerFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Friends {\n    friends {\n      ...PlayerFields\n      goingTo {\n        id\n        title\n        startsAt\n      }\n    }\n    friendRequests {\n      id\n      createdAt\n      from {\n        ...PlayerFields\n      }\n    }\n    sentFriendRequests {\n      id\n      createdAt\n      to {\n        ...PlayerFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PlayerByFriendCode($code: String!) {\n    playerByFriendCode(code: $code) {\n      ...PlayerFields\n    }\n  }\n"): (typeof documents)["\n  query PlayerByFriendCode($code: String!) {\n    playerByFriendCode(code: $code) {\n      ...PlayerFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Player($id: ID!) {\n    player(id: $id) {\n      ...PlayerFields\n      goingTo {\n        ...EventFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Player($id: ID!) {\n    player(id: $id) {\n      ...PlayerFields\n      goingTo {\n        ...EventFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendFriendRequest($code: String!) {\n    sendFriendRequest(code: $code) {\n      ...PlayerFields\n    }\n  }\n"): (typeof documents)["\n  mutation SendFriendRequest($code: String!) {\n    sendFriendRequest(code: $code) {\n      ...PlayerFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RespondToFriendRequest($id: ID!, $accept: Boolean!) {\n    respondToFriendRequest(id: $id, accept: $accept)\n  }\n"): (typeof documents)["\n  mutation RespondToFriendRequest($id: ID!, $accept: Boolean!) {\n    respondToFriendRequest(id: $id, accept: $accept)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelFriendRequest($id: ID!) {\n    cancelFriendRequest(id: $id)\n  }\n"): (typeof documents)["\n  mutation CancelFriendRequest($id: ID!) {\n    cancelFriendRequest(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveFriend($playerId: ID!) {\n    removeFriend(playerId: $playerId)\n  }\n"): (typeof documents)["\n  mutation RemoveFriend($playerId: ID!) {\n    removeFriend(playerId: $playerId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment BuskerPinFields on BuskerPin {\n    id\n    kind\n    name\n    genre\n    description\n    tipUrl\n    latitude\n    longitude\n    expiresAt\n    sightings\n    nearPlace\n    mine\n    spottedByMe\n  }\n"): (typeof documents)["\n  fragment BuskerPinFields on BuskerPin {\n    id\n    kind\n    name\n    genre\n    description\n    tipUrl\n    latitude\n    longitude\n    expiresAt\n    sightings\n    nearPlace\n    mine\n    spottedByMe\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query BuskerPins {\n    buskerPins {\n      ...BuskerPinFields\n    }\n  }\n"): (typeof documents)["\n  query BuskerPins {\n    buskerPins {\n      ...BuskerPinFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation GoLive($input: PerformingPinInput!) {\n    goLive(input: $input) {\n      ...BuskerPinFields\n    }\n  }\n"): (typeof documents)["\n  mutation GoLive($input: PerformingPinInput!) {\n    goLive(input: $input) {\n      ...BuskerPinFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SpotBusker($input: SpottedPinInput!) {\n    spotBusker(input: $input) {\n      addedToExisting\n      pin {\n        ...BuskerPinFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SpotBusker($input: SpottedPinInput!) {\n    spotBusker(input: $input) {\n      addedToExisting\n      pin {\n        ...BuskerPinFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation EndBuskerPin($id: ID!) {\n    endBuskerPin(id: $id)\n  }\n"): (typeof documents)["\n  mutation EndBuskerPin($id: ID!) {\n    endBuskerPin(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ArtistFields on ArtistProfile {\n    id\n    name\n    handle\n    genre\n    bio\n    hidden\n    mine\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n  }\n"): (typeof documents)["\n  fragment ArtistFields on ArtistProfile {\n    id\n    name\n    handle\n    genre\n    bio\n    hidden\n    mine\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment LineupSlotFields on LineupSlot {\n    id\n    status\n    position\n    setStartsAt\n    setMinutes\n    artist {\n      id\n      name\n      genre\n    }\n  }\n"): (typeof documents)["\n  fragment LineupSlotFields on LineupSlot {\n    id\n    status\n    position\n    setStartsAt\n    setMinutes\n    artist {\n      id\n      name\n      genre\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment LineupEventFields on Event {\n    id\n    title\n    startsAt\n    doorsAt\n    endsAt\n    priceMinCents\n    pwyc\n    canManageLineup\n    lineupChangesUnsent\n    inviteCode\n    venue {\n      id\n      name\n    }\n    lineup {\n      ...LineupSlotFields\n    }\n    lineupWaiting {\n      ...LineupSlotFields\n    }\n  }\n"): (typeof documents)["\n  fragment LineupEventFields on Event {\n    id\n    title\n    startsAt\n    doorsAt\n    endsAt\n    priceMinCents\n    pwyc\n    canManageLineup\n    lineupChangesUnsent\n    inviteCode\n    venue {\n      id\n      name\n    }\n    lineup {\n      ...LineupSlotFields\n    }\n    lineupWaiting {\n      ...LineupSlotFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyArtistProfile {\n    myArtistProfile {\n      ...ArtistFields\n      invites {\n        id\n        event {\n          ...EventFields\n        }\n      }\n      requests {\n        id\n        event {\n          ...EventFields\n        }\n      }\n      upcomingShows {\n        ...EventFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query MyArtistProfile {\n    myArtistProfile {\n      ...ArtistFields\n      invites {\n        id\n        event {\n          ...EventFields\n        }\n      }\n      requests {\n        id\n        event {\n          ...EventFields\n        }\n      }\n      upcomingShows {\n        ...EventFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ArtistProfile($id: ID!) {\n    artistProfile(id: $id) {\n      ...ArtistFields\n      followerCount\n      followedByMe\n      upcomingShows {\n        ...EventFields\n      }\n      pastShows {\n        ...EventFields\n      }\n      pastShowCount\n      venuesPlayed {\n        venueId\n        name\n        shows\n        lastAt\n      }\n    }\n  }\n"): (typeof documents)["\n  query ArtistProfile($id: ID!) {\n    artistProfile(id: $id) {\n      ...ArtistFields\n      followerCount\n      followedByMe\n      upcomingShows {\n        ...EventFields\n      }\n      pastShows {\n        ...EventFields\n      }\n      pastShowCount\n      venuesPlayed {\n        venueId\n        name\n        shows\n        lastAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation FollowArtist($id: ID!) {\n    followArtist(id: $id) {\n      id\n      followerCount\n      followedByMe\n    }\n  }\n"): (typeof documents)["\n  mutation FollowArtist($id: ID!) {\n    followArtist(id: $id) {\n      id\n      followerCount\n      followedByMe\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnfollowArtist($id: ID!) {\n    unfollowArtist(id: $id) {\n      id\n      followerCount\n      followedByMe\n    }\n  }\n"): (typeof documents)["\n  mutation UnfollowArtist($id: ID!) {\n    unfollowArtist(id: $id) {\n      id\n      followerCount\n      followedByMe\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query FollowedArtists {\n    followedArtists {\n      id\n      name\n      genre\n      hidden\n      upcomingShows {\n        id\n        title\n        startsAt\n        venue {\n          id\n          name\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query FollowedArtists {\n    followedArtists {\n      id\n      name\n      genre\n      hidden\n      upcomingShows {\n        id\n        title\n        startsAt\n        venue {\n          id\n          name\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ArtistProfilesNamed($name: String!) {\n    artistProfilesNamed(name: $name) {\n      id\n      name\n      genre\n    }\n  }\n"): (typeof documents)["\n  query ArtistProfilesNamed($name: String!) {\n    artistProfilesNamed(name: $name) {\n      id\n      name\n      genre\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SearchArtists($text: String!) {\n    searchArtists(text: $text) {\n      id\n      name\n      genre\n      mine\n    }\n  }\n"): (typeof documents)["\n  query SearchArtists($text: String!) {\n    searchArtists(text: $text) {\n      id\n      name\n      genre\n      mine\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Lineup($id: ID!) {\n    event(id: $id) {\n      ...LineupEventFields\n    }\n    myArtistProfile {\n      id\n    }\n  }\n"): (typeof documents)["\n  query Lineup($id: ID!) {\n    event(id: $id) {\n      ...LineupEventFields\n    }\n    myArtistProfile {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query EventByInviteCode($code: String!) {\n    eventByInviteCode(code: $code) {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query EventByInviteCode($code: String!) {\n    eventByInviteCode(code: $code) {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query HiddenArtists {\n    hiddenArtists {\n      id\n      name\n      genre\n    }\n  }\n"): (typeof documents)["\n  query HiddenArtists {\n    hiddenArtists {\n      id\n      name\n      genre\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SaveArtistProfile($input: ArtistProfileInput!) {\n    saveArtistProfile(input: $input) {\n      ...ArtistFields\n    }\n  }\n"): (typeof documents)["\n  mutation SaveArtistProfile($input: ArtistProfileInput!) {\n    saveArtistProfile(input: $input) {\n      ...ArtistFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteArtistProfile {\n    deleteArtistProfile\n  }\n"): (typeof documents)["\n  mutation DeleteArtistProfile {\n    deleteArtistProfile\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetArtistHidden($id: ID!, $hidden: Boolean!) {\n    setArtistHidden(id: $id, hidden: $hidden) {\n      id\n      hidden\n    }\n  }\n"): (typeof documents)["\n  mutation SetArtistHidden($id: ID!, $hidden: Boolean!) {\n    setArtistHidden(id: $id, hidden: $hidden) {\n      id\n      hidden\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation NewEventInviteCode($eventId: ID!) {\n    newEventInviteCode(eventId: $eventId) {\n      id\n      inviteCode\n    }\n  }\n"): (typeof documents)["\n  mutation NewEventInviteCode($eventId: ID!) {\n    newEventInviteCode(eventId: $eventId) {\n      id\n      inviteCode\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation InviteToLineup($eventId: ID!, $artistId: ID!) {\n    inviteToLineup(eventId: $eventId, artistId: $artistId) {\n      ...LineupEventFields\n    }\n  }\n"): (typeof documents)["\n  mutation InviteToLineup($eventId: ID!, $artistId: ID!) {\n    inviteToLineup(eventId: $eventId, artistId: $artistId) {\n      ...LineupEventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AskToJoinLineup($code: String!) {\n    askToJoinLineup(code: $code) {\n      id\n      title\n    }\n  }\n"): (typeof documents)["\n  mutation AskToJoinLineup($code: String!) {\n    askToJoinLineup(code: $code) {\n      id\n      title\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RespondToLineupInvite($slotId: ID!, $accept: Boolean!) {\n    respondToLineupInvite(slotId: $slotId, accept: $accept)\n  }\n"): (typeof documents)["\n  mutation RespondToLineupInvite($slotId: ID!, $accept: Boolean!) {\n    respondToLineupInvite(slotId: $slotId, accept: $accept)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReviewLineupRequest($slotId: ID!, $approve: Boolean!) {\n    reviewLineupRequest(slotId: $slotId, approve: $approve) {\n      ...LineupEventFields\n    }\n  }\n"): (typeof documents)["\n  mutation ReviewLineupRequest($slotId: ID!, $approve: Boolean!) {\n    reviewLineupRequest(slotId: $slotId, approve: $approve) {\n      ...LineupEventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveFromLineup($slotId: ID!) {\n    removeFromLineup(slotId: $slotId)\n  }\n"): (typeof documents)["\n  mutation RemoveFromLineup($slotId: ID!) {\n    removeFromLineup(slotId: $slotId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MoveLineupSlot($slotId: ID!, $earlier: Boolean!) {\n    moveLineupSlot(slotId: $slotId, earlier: $earlier) {\n      ...LineupEventFields\n    }\n  }\n"): (typeof documents)["\n  mutation MoveLineupSlot($slotId: ID!, $earlier: Boolean!) {\n    moveLineupSlot(slotId: $slotId, earlier: $earlier) {\n      ...LineupEventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation NotifyLineupChange($eventId: ID!) {\n    notifyLineupChange(eventId: $eventId) {\n      ...LineupEventFields\n    }\n  }\n"): (typeof documents)["\n  mutation NotifyLineupChange($eventId: ID!) {\n    notifyLineupChange(eventId: $eventId) {\n      ...LineupEventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetLineupSetTime($slotId: ID!, $startTime: String, $minutes: Int) {\n    setLineupSetTime(slotId: $slotId, startTime: $startTime, minutes: $minutes) {\n      ...LineupEventFields\n    }\n  }\n"): (typeof documents)["\n  mutation SetLineupSetTime($slotId: ID!, $startTime: String, $minutes: Int) {\n    setLineupSetTime(slotId: $slotId, startTime: $startTime, minutes: $minutes) {\n      ...LineupEventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Search($text: String, $genre: String) {\n    search(text: $text, genre: $genre) {\n      venues {\n        id\n        name\n        venueType\n        address\n      }\n      events {\n        ...EventFields\n      }\n      artists {\n        id\n        name\n        genre\n        followedByMe\n        upcomingShows {\n          id\n          startsAt\n          venue {\n            id\n            name\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Search($text: String, $genre: String) {\n    search(text: $text, genre: $genre) {\n      venues {\n        id\n        name\n        venueType\n        address\n      }\n      events {\n        ...EventFields\n      }\n      artists {\n        id\n        name\n        genre\n        followedByMe\n        upcomingShows {\n          id\n          startsAt\n          venue {\n            id\n            name\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RespondToShowRequest($id: ID!, $accept: Boolean!) {\n    respondToShowRequest(id: $id, accept: $accept) {\n      id\n      status\n      canDecide\n    }\n  }\n"): (typeof documents)["\n  mutation RespondToShowRequest($id: ID!, $accept: Boolean!) {\n    respondToShowRequest(id: $id, accept: $accept) {\n      id\n      status\n      canDecide\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ShareLocation {\n    shareLocation\n  }\n"): (typeof documents)["\n  query ShareLocation {\n    shareLocation\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LocationSharing {\n    locationSharing {\n      on\n      until\n      audience\n      friendIds\n      viewers\n    }\n  }\n"): (typeof documents)["\n  query LocationSharing {\n    locationSharing {\n      on\n      until\n      audience\n      friendIds\n      viewers\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query FriendNames {\n    friends {\n      id\n      playerName\n    }\n  }\n"): (typeof documents)["\n  query FriendNames {\n    friends {\n      id\n      playerName\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetShareLocation($on: Boolean!, $minutes: Int) {\n    setShareLocation(on: $on, minutes: $minutes)\n  }\n"): (typeof documents)["\n  mutation SetShareLocation($on: Boolean!, $minutes: Int) {\n    setShareLocation(on: $on, minutes: $minutes)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetLocationAudience($audience: LocationAudience!, $friendIds: [ID!]) {\n    setLocationAudience(audience: $audience, friendIds: $friendIds)\n  }\n"): (typeof documents)["\n  mutation SetLocationAudience($audience: LocationAudience!, $friendIds: [ID!]) {\n    setLocationAudience(audience: $audience, friendIds: $friendIds)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateSharedLocation($latitude: Float!, $longitude: Float!) {\n    updateSharedLocation(latitude: $latitude, longitude: $longitude)\n  }\n"): (typeof documents)["\n  mutation UpdateSharedLocation($latitude: Float!, $longitude: Float!) {\n    updateSharedLocation(latitude: $latitude, longitude: $longitude)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SharedLocations {\n    sharedLocations {\n      latitude\n      longitude\n      updatedAt\n      player {\n        id\n        playerName\n      }\n    }\n  }\n"): (typeof documents)["\n  query SharedLocations {\n    sharedLocations {\n      latitude\n      longitude\n      updatedAt\n      player {\n        id\n        playerName\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StatSheet {\n    me {\n      id\n      profile {\n        id\n        stats {\n          since\n          gigs\n          venues\n          hours\n          genres {\n            genre\n            count\n          }\n          months {\n            month\n            count\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query StatSheet {\n    me {\n      id\n      profile {\n        id\n        stats {\n          since\n          gigs\n          venues\n          hours\n          genres {\n            genre\n            count\n          }\n          months {\n            month\n            count\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PlayerStats($id: ID!) {\n    player(id: $id) {\n      id\n      playerName\n      stats {\n        since\n        gigs\n        venues\n        hours\n        genres {\n          genre\n          count\n        }\n        months {\n          month\n          count\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query PlayerStats($id: ID!) {\n    player(id: $id) {\n      id\n      playerName\n      stats {\n        since\n        gigs\n        venues\n        hours\n        genres {\n          genre\n          count\n        }\n        months {\n          month\n          count\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment SupportRequestFields on SupportRequest {\n    id\n    kind\n    status\n    message\n    adminNote\n    createdAt\n    updatedAt\n    venue {\n      id\n      name\n    }\n  }\n"): (typeof documents)["\n  fragment SupportRequestFields on SupportRequest {\n    id\n    kind\n    status\n    message\n    adminNote\n    createdAt\n    updatedAt\n    venue {\n      id\n      name\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MySupportRequests {\n    mySupportRequests {\n      ...SupportRequestFields\n    }\n  }\n"): (typeof documents)["\n  query MySupportRequests {\n    mySupportRequests {\n      ...SupportRequestFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminSupportRequests {\n    supportRequests {\n      ...SupportRequestFields\n      from {\n        id\n        playerName\n      }\n      fromAccount {\n        username\n        email\n      }\n      venue {\n        id\n        name\n        owner {\n          id\n          playerName\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminSupportRequests {\n    supportRequests {\n      ...SupportRequestFields\n      from {\n        id\n        playerName\n      }\n      fromAccount {\n        username\n        email\n      }\n      venue {\n        id\n        name\n        owner {\n          id\n          playerName\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendSupportRequest($kind: SupportRequestKind!, $venueId: ID, $message: String!) {\n    sendSupportRequest(kind: $kind, venueId: $venueId, message: $message) {\n      ...SupportRequestFields\n    }\n  }\n"): (typeof documents)["\n  mutation SendSupportRequest($kind: SupportRequestKind!, $venueId: ID, $message: String!) {\n    sendSupportRequest(kind: $kind, venueId: $venueId, message: $message) {\n      ...SupportRequestFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AnswerSupportRequest(\n    $id: ID!\n    $status: SupportRequestStatus!\n    $note: String\n    $giveVenueBack: Boolean\n  ) {\n    answerSupportRequest(id: $id, status: $status, note: $note, giveVenueBack: $giveVenueBack) {\n      ...SupportRequestFields\n    }\n  }\n"): (typeof documents)["\n  mutation AnswerSupportRequest(\n    $id: ID!\n    $status: SupportRequestStatus!\n    $note: String\n    $giveVenueBack: Boolean\n  ) {\n    answerSupportRequest(id: $id, status: $status, note: $note, giveVenueBack: $giveVenueBack) {\n      ...SupportRequestFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SupportVenue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n    }\n  }\n"): (typeof documents)["\n  query SupportVenue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation JoinWaitlist($eventId: ID!, $join: Boolean!) {\n    joinWaitlist(eventId: $eventId, join: $join)\n  }\n"): (typeof documents)["\n  mutation JoinWaitlist($eventId: ID!, $join: Boolean!) {\n    joinWaitlist(eventId: $eventId, join: $join)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GuestList($eventId: ID!) {\n    guestList(eventId: $eventId) {\n      code\n      name\n      usedAt\n    }\n  }\n"): (typeof documents)["\n  query GuestList($eventId: ID!) {\n    guestList(eventId: $eventId) {\n      code\n      name\n      usedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdmitGuests($eventId: ID!, $admits: [AdmitInput!]!) {\n    admitGuests(eventId: $eventId, admits: $admits) {\n      code\n      name\n      usedAt\n    }\n  }\n"): (typeof documents)["\n  mutation AdmitGuests($eventId: ID!, $admits: [AdmitInput!]!) {\n    admitGuests(eventId: $eventId, admits: $admits) {\n      code\n      name\n      usedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query HostShows($hostId: ID!) {\n    hostName(hostId: $hostId)\n    hostShows(hostId: $hostId) {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query HostShows($hostId: ID!) {\n    hostName(hostId: $hostId)\n    hostShows(hostId: $hostId) {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query HandleProblem($name: String!) {\n    handleProblem(name: $name)\n  }\n"): (typeof documents)["\n  query HandleProblem($name: String!) {\n    handleProblem(name: $name)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LinkPath($text: String!) {\n    linkPath(text: $text)\n  }\n"): (typeof documents)["\n  query LinkPath($text: String!) {\n    linkPath(text: $text)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyHostHandle {\n    myHostHandle {\n      name\n      canHave\n    }\n  }\n"): (typeof documents)["\n  query MyHostHandle {\n    myHostHandle {\n      name\n      canHave\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetHandle($kind: HandleKind!, $id: ID, $name: String) {\n    setHandle(kind: $kind, id: $id, name: $name)\n  }\n"): (typeof documents)["\n  mutation SetHandle($kind: HandleKind!, $id: ID, $name: String) {\n    setHandle(kind: $kind, id: $id, name: $name)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment AdminHitFields on AdminHit {\n    kind\n    id\n    title\n    subtitle\n    flags\n  }\n"): (typeof documents)["\n  fragment AdminHitFields on AdminHit {\n    kind\n    id\n    title\n    subtitle\n    flags\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminSearch($text: String!) {\n    adminSearch(text: $text) {\n      venues {\n        ...AdminHitFields\n      }\n      shows {\n        ...AdminHitFields\n      }\n      players {\n        ...AdminHitFields\n      }\n      bands {\n        ...AdminHitFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminSearch($text: String!) {\n    adminSearch(text: $text) {\n      venues {\n        ...AdminHitFields\n      }\n      shows {\n        ...AdminHitFields\n      }\n      players {\n        ...AdminHitFields\n      }\n      bands {\n        ...AdminHitFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminRecord($kind: String!, $id: ID!) {\n    adminRecord(kind: $kind, id: $id) {\n      kind\n      id\n      title\n      subtitle\n      flags\n      publicPath\n      hidden\n      venueFields {\n        name\n        address\n        phone\n        website\n        instagram\n        latitude\n        longitude\n      }\n      log {\n        id\n        action\n        reason\n        by\n        at\n        changes\n        open\n      }\n      facts {\n        label\n        value\n        link {\n          kind\n          id\n        }\n      }\n      lists {\n        title\n        empty\n        items {\n          ...AdminHitFields\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminRecord($kind: String!, $id: ID!) {\n    adminRecord(kind: $kind, id: $id) {\n      kind\n      id\n      title\n      subtitle\n      flags\n      publicPath\n      hidden\n      venueFields {\n        name\n        address\n        phone\n        website\n        instagram\n        latitude\n        longitude\n      }\n      log {\n        id\n        action\n        reason\n        by\n        at\n        changes\n        open\n      }\n      facts {\n        label\n        value\n        link {\n          kind\n          id\n        }\n      }\n      lists {\n        title\n        empty\n        items {\n          ...AdminHitFields\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminLevel {\n    adminLevel\n  }\n"): (typeof documents)["\n  query AdminLevel {\n    adminLevel\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminOpenFlags {\n    adminOpenFlags {\n      id\n      reason\n      by\n      at\n      path\n    }\n  }\n"): (typeof documents)["\n  query AdminOpenFlags {\n    adminOpenFlags {\n      id\n      reason\n      by\n      at\n      path\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminSetHidden($kind: String!, $id: ID!, $hidden: Boolean!, $reason: String!) {\n    adminSetHidden(kind: $kind, id: $id, hidden: $hidden, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminSetHidden($kind: String!, $id: ID!, $hidden: Boolean!, $reason: String!) {\n    adminSetHidden(kind: $kind, id: $id, hidden: $hidden, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminEditVenue(\n    $id: ID!\n    $reason: String!\n    $name: String\n    $address: String\n    $phone: String\n    $website: String\n    $instagram: String\n    $latitude: Float\n    $longitude: Float\n  ) {\n    adminEditVenue(\n      id: $id\n      reason: $reason\n      name: $name\n      address: $address\n      phone: $phone\n      website: $website\n      instagram: $instagram\n      latitude: $latitude\n      longitude: $longitude\n    )\n  }\n"): (typeof documents)["\n  mutation AdminEditVenue(\n    $id: ID!\n    $reason: String!\n    $name: String\n    $address: String\n    $phone: String\n    $website: String\n    $instagram: String\n    $latitude: Float\n    $longitude: Float\n  ) {\n    adminEditVenue(\n      id: $id\n      reason: $reason\n      name: $name\n      address: $address\n      phone: $phone\n      website: $website\n      instagram: $instagram\n      latitude: $latitude\n      longitude: $longitude\n    )\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminRenewVenue($id: ID!, $reason: String!) {\n    adminRenewVenue(id: $id, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminRenewVenue($id: ID!, $reason: String!) {\n    adminRenewVenue(id: $id, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminFlag($kind: String!, $id: ID!, $note: String!) {\n    adminFlag(kind: $kind, id: $id, note: $note)\n  }\n"): (typeof documents)["\n  mutation AdminFlag($kind: String!, $id: ID!, $note: String!) {\n    adminFlag(kind: $kind, id: $id, note: $note)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminResolveFlag($id: ID!, $note: String!) {\n    adminResolveFlag(id: $id, note: $note)\n  }\n"): (typeof documents)["\n  mutation AdminResolveFlag($id: ID!, $note: String!) {\n    adminResolveFlag(id: $id, note: $note)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminRevealEmail($userId: ID!, $reason: String!) {\n    adminRevealEmail(userId: $userId, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminRevealEmail($userId: ID!, $reason: String!) {\n    adminRevealEmail(userId: $userId, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminDelete($kind: String!, $id: ID!, $reason: String!) {\n    adminDelete(kind: $kind, id: $id, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminDelete($kind: String!, $id: ID!, $reason: String!) {\n    adminDelete(kind: $kind, id: $id, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminRestore($kind: String!, $id: ID!, $reason: String!) {\n    adminRestore(kind: $kind, id: $id, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminRestore($kind: String!, $id: ID!, $reason: String!) {\n    adminRestore(kind: $kind, id: $id, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminDeleteForever($kind: String!, $id: ID!, $reason: String!) {\n    adminDeleteForever(kind: $kind, id: $id, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminDeleteForever($kind: String!, $id: ID!, $reason: String!) {\n    adminDeleteForever(kind: $kind, id: $id, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminAdjustBalance($userId: ID!, $reason: String!, $gems: Boolean!, $amount: Int!) {\n    adminAdjustBalance(userId: $userId, reason: $reason, gems: $gems, amount: $amount)\n  }\n"): (typeof documents)["\n  mutation AdminAdjustBalance($userId: ID!, $reason: String!, $gems: Boolean!, $amount: Int!) {\n    adminAdjustBalance(userId: $userId, reason: $reason, gems: $gems, amount: $amount)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminSetHostStamp($userId: ID!, $reason: String!, $on: Boolean!) {\n    adminSetHostStamp(userId: $userId, reason: $reason, on: $on)\n  }\n"): (typeof documents)["\n  mutation AdminSetHostStamp($userId: ID!, $reason: String!, $on: Boolean!) {\n    adminSetHostStamp(userId: $userId, reason: $reason, on: $on)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminSetHelper($userId: ID!, $reason: String!, $on: Boolean!) {\n    adminSetHelper(userId: $userId, reason: $reason, on: $on)\n  }\n"): (typeof documents)["\n  mutation AdminSetHelper($userId: ID!, $reason: String!, $on: Boolean!) {\n    adminSetHelper(userId: $userId, reason: $reason, on: $on)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminSignOutEverywhere($userId: ID!, $reason: String!) {\n    adminSignOutEverywhere(userId: $userId, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminSignOutEverywhere($userId: ID!, $reason: String!) {\n    adminSignOutEverywhere(userId: $userId, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminSuspend($userId: ID!, $reason: String!, $days: Int) {\n    adminSuspend(userId: $userId, reason: $reason, days: $days)\n  }\n"): (typeof documents)["\n  mutation AdminSuspend($userId: ID!, $reason: String!, $days: Int) {\n    adminSuspend(userId: $userId, reason: $reason, days: $days)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminLiftSuspension($userId: ID!, $reason: String!) {\n    adminLiftSuspension(userId: $userId, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminLiftSuspension($userId: ID!, $reason: String!) {\n    adminLiftSuspension(userId: $userId, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminDashboard {\n    adminDashboard {\n      waiting {\n        label\n        value\n        path\n      }\n      week {\n        label\n        value\n      }\n      cleanup {\n        label\n        value\n      }\n      helpers {\n        id\n        name\n        hides\n        flags\n      }\n      recent {\n        id\n        action\n        reason\n        by\n        at\n        what\n        path\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminDashboard {\n    adminDashboard {\n      waiting {\n        label\n        value\n        path\n      }\n      week {\n        label\n        value\n      }\n      cleanup {\n        label\n        value\n      }\n      helpers {\n        id\n        name\n        hides\n        flags\n      }\n      recent {\n        id\n        action\n        reason\n        by\n        at\n        what\n        path\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminRestoreAccount($userId: ID!, $reason: String!) {\n    adminRestoreAccount(userId: $userId, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminRestoreAccount($userId: ID!, $reason: String!) {\n    adminRestoreAccount(userId: $userId, reason: $reason)\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;