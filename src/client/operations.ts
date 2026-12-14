// Every GraphQL operation the browser sends. After changing one (or the schema), run
// `npm run codegen` to regenerate the types in src/gql.
import { graphql } from "@/gql";

/** Everything the app shows about the player. Mutations return it too, so pages update. */
export const PROFILE_FIELDS = graphql(`
  fragment ProfileFields on Profile {
    id
    playerName
    friendCode
    characterCreated
    tutorialSeen
    level
    points
    coins
    xp
    checkInCount
    approvedHost
    favoriteGenres
    character {
      skin
      hair
      hairColor
      outfit
    }
    equipped {
      hat
      shirt
      pants
      shoes
      accessory
    }
  }
`);

export const ME_QUERY = graphql(`
  query Me {
    me {
      id
      email
      username
      emailVerified
      isAdmin
      isHelper
      ownedItemIds
      profile {
        ...ProfileFields
      }
    }
  }
`);

export const CREATE_CHARACTER = graphql(`
  mutation CreateCharacter(
    $playerName: String!
    $character: CharacterInput!
    $favoriteGenres: [String!]!
  ) {
    createCharacter(
      playerName: $playerName
      character: $character
      favoriteGenres: $favoriteGenres
    ) {
      ...ProfileFields
    }
  }
`);

export const FINISH_TUTORIAL = graphql(`
  mutation FinishTutorial {
    finishTutorial {
      id
      tutorialSeen
    }
  }
`);

export const UPDATE_CHARACTER = graphql(`
  mutation UpdateCharacter($character: CharacterInput!) {
    updateCharacter(character: $character) {
      ...ProfileFields
    }
  }
`);

export const UPDATE_PROFILE = graphql(`
  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {
    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {
      ...ProfileFields
    }
  }
`);

/** Buying changes what they own, their balance and what they wear: it returns all of it. */
export const BUY_ITEM = graphql(`
  mutation BuyItem($itemId: ID!) {
    buyItem(itemId: $itemId) {
      id
      ownedItemIds
      profile {
        ...ProfileFields
      }
    }
  }
`);

export const EQUIP_ITEM = graphql(`
  mutation EquipItem($itemId: ID!) {
    equipItem(itemId: $itemId) {
      ...ProfileFields
    }
  }
`);

export const UNEQUIP_ITEM = graphql(`
  mutation UnequipItem($slot: ItemSlot!) {
    unequipItem(slot: $slot) {
      ...ProfileFields
    }
  }
`);

/** What the event cards and lists show about a show. */
export const EVENT_FIELDS = graphql(`
  fragment EventFields on Event {
    id
    venueId
    title
    artistName
    startsAt
    doorsAt
    endsAt
    genres
    priceMinCents
    priceMaxCents
    pwyc
    ticketUrl
    isFeatured
    status
    source
    isGoing
    goingCount
    friendsGoing {
      id
      playerName
      level
      favoriteGenres
      character {
        outfit
      }
    }
    isMine
    canEdit
    canDecide
    links {
      spotify
      appleMusic
      bandcamp
      soundcloud
      instagram
      website
    }
    venue {
      id
      name
      address
      website
      latitude
      longitude
      venueType
    }
  }
`);

/** Today's shows: the map makes their venues' pins dance and lists them under Live Now. */
export const EVENTS_TODAY_QUERY = graphql(`
  query EventsToday {
    eventsToday {
      ...EventFields
    }
  }
`);

/** Discover: shows from today on. */
export const UPCOMING_EVENTS_QUERY = graphql(`
  query UpcomingEvents {
    upcomingEvents {
      ...EventFields
    }
  }
`);

/** The Calendar's month (Toronto days, both included). */
export const EVENTS_BETWEEN_QUERY = graphql(`
  query EventsBetween($from: String!, $to: String!) {
    eventsBetween(from: $from, to: $to) {
      ...EventFields
    }
  }
`);

/** My Events: shows the player is going to, and the ones they created. */
export const MY_EVENTS_QUERY = graphql(`
  query MyEvents {
    myRsvpEvents {
      ...EventFields
    }
    myCreatedEvents {
      ...EventFields
    }
  }
`);

/** The artist page: their shows, past and upcoming. */
export const ARTIST_EVENTS_QUERY = graphql(`
  query ArtistEvents($name: String!) {
    artistEvents(name: $name) {
      ...EventFields
    }
  }
`);

/** One show, for its page and the Edit Event form. */
export const EVENT_QUERY = graphql(`
  query Event($id: ID!) {
    event(id: $id) {
      ...EventFields
      description
      bands
      canManageLineup
      ageLimit
      capacity
      rainPlan
      rainNote
      rainPlanOn
      directions
      oneOff
      showCode
      host {
        id
        name
        approved
      }
      canRate
      myRating
      reportedByMe
      spotsLeft
      onWaitlist
      waitlistCount
      myTicket {
        code
        usedAt
      }
      access {
        stepFree
        washroom
        seating
        quiet
        note
      }
      seriesDays {
        eventId
        day
        cancelled
      }
      lineup {
        ...LineupSlotFields
      }
    }
  }
`);

export const SET_RSVP = graphql(`
  mutation SetRsvp($eventId: ID!, $going: Boolean!) {
    setRsvp(eventId: $eventId, going: $going) {
      id
      isGoing
      goingCount
    }
  }
`);

export const CREATE_EVENT = graphql(`
  mutation CreateEvent($input: EventInput!) {
    createEvent(input: $input) {
      ...EventFields
      description
    }
  }
`);

export const UPDATE_EVENT = graphql(`
  mutation UpdateEvent($id: ID!, $input: EventInput!) {
    updateEvent(id: $id, input: $input) {
      ...EventFields
      description
      bands
    }
  }
`);

export const SET_SHOW_BANDS = graphql(`
  mutation SetShowBands($eventId: ID!, $bands: [String!]!) {
    setShowBands(eventId: $eventId, bands: $bands) {
      id
      artistName
      bands
    }
  }
`);

export const CANCEL_EVENT = graphql(`
  mutation CancelEvent($id: ID!, $reason: String) {
    cancelEvent(id: $id, reason: $reason) {
      id
      status
    }
  }
`);

export const HIDE_EVENT = graphql(`
  mutation HideEvent($id: ID!) {
    hideEvent(id: $id) {
      id
      status
    }
  }
`);

export const UNPUBLISH_EVENT = graphql(`
  mutation UnpublishEvent($id: ID!) {
    unpublishEvent(id: $id) {
      id
      status
    }
  }
`);

export const PUBLISH_EVENT = graphql(`
  mutation PublishEvent($id: ID!) {
    publishEvent(id: $id) {
      id
      status
    }
  }
`);

export const RESTORE_EVENT = graphql(`
  mutation RestoreEvent($id: ID!) {
    restoreEvent(id: $id) {
      id
      status
    }
  }
`);

export const ADMIN_HIDDEN_EVENTS_QUERY = graphql(`
  query AdminHiddenEvents {
    adminHiddenEvents {
      id
      title
      artistName
      startsAt
      venue {
        id
        name
      }
    }
  }
`);

/** One venue's details, for the map's bottom sheet and the venue page. */
export const VENUE_QUERY = graphql(`
  query Venue($id: ID!) {
    venue(id: $id) {
      id
      name
      latitude
      longitude
      venueType
      address
      phone
      website
      instagram
      hours
      isSupporter
      specialOffers
      points
      fromOpenStreetMap
      myCheckIns
      showOnNow {
        id
        title
      }
      hidden
      hasManager
      managedByMe
      canManage
      ...VenueOwnerFields
      myClaim {
        id
        status
      }
      myPlayRequest {
        id
        status
      }
      openSlots {
        ...OpenSlotFields
      }
      upcomingEvents {
        ...EventFields
      }
    }
  }
`);

// ---- Points: check-ins and daily quests ----

/** Today's quests, with what the Profile page shows beside them. */
export const DAILY_QUEST_FIELDS = graphql(`
  fragment DailyQuestFields on DailyQuest {
    id
    cadence
    icon
    title
    description
    xp
    goal
    progress
    completed
  }
`);

/** What a check-in earned, plus the player afterwards (so balances and quests update). */
export const CHECK_IN_REWARD_FIELDS = graphql(`
  fragment CheckInRewardFields on CheckInReward {
    venueId
    venueName
    method
    points
    previousPoints
    checkInCount
    xp
    previousXp
    previousLevel
    level
    coinsEarned
    me {
      id
      venuesCheckedInToday
      dailyQuests {
        ...DailyQuestFields
      }
      weeklyQuests {
        ...DailyQuestFields
      }
      monthlyQuests {
        ...DailyQuestFields
      }
      profile {
        ...ProfileFields
      }
    }
  }
`);

export const CHECK_IN_WITH_CODE = graphql(`
  mutation CheckInWithCode($code: String!) {
    checkInWithCode(code: $code) {
      ...CheckInRewardFields
    }
  }
`);

export const CHECK_IN_BY_LOCATION = graphql(`
  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {
    checkInByLocation(venueId: $venueId, location: $location) {
      ...CheckInRewardFields
    }
  }
`);

/** Venues the player has checked in at today (the "You're nearby" card skips them). */
export const CHECKED_IN_TODAY_QUERY = graphql(`
  query CheckedInToday {
    me {
      id
      venuesCheckedInToday
    }
  }
`);

export const DAILY_QUESTS_QUERY = graphql(`
  query DailyQuests {
    me {
      id
      dailyQuests {
        ...DailyQuestFields
      }
      weeklyQuests {
        ...DailyQuestFields
      }
      monthlyQuests {
        ...DailyQuestFields
      }
      profile {
        id
        points
        weekStreak
      }
    }
  }
`);

export const CLAIM_QUEST = graphql(`
  mutation ClaimQuest($questId: ID!) {
    claimQuest(questId: $questId) {
      id
      dailyQuests {
        ...DailyQuestFields
      }
      weeklyQuests {
        ...DailyQuestFields
      }
      monthlyQuests {
        ...DailyQuestFields
      }
      profile {
        id
        points
      }
    }
  }
`);

// ---- Venues: Add Venue, claims, Request to Play, open slots, the dashboard and admin ----

export const OPEN_SLOT_FIELDS = graphql(`
  fragment OpenSlotFields on OpenSlot {
    id
    title
    date
    genres
    pay
    description
    status
    appliedByMe
  }
`);

export const SUBMISSION_FIELDS = graphql(`
  fragment SubmissionFields on VenueSubmission {
    id
    venueType
    name
    description
    address
    latitude
    longitude
    eventDate
    showCode
    endDate
    startTime
    endTime
    genre
    admission
    coverCents
    ageLimit
    rainPlan
    rainNote
    lineup {
      day
      bands
    }
    confirmedHouseRules
    capacity
    phone
    website
    instagram
    facebook
    socialLink
    confirmedAdult
    confirmedPermission
    confirmedAt
    status
    reviewNote
    createdAt
    venueId
    submitterName
  }
`);

export const MY_SUBMISSIONS_QUERY = graphql(`
  query MySubmissions {
    mySubmissions {
      ...SubmissionFields
    }
  }
`);

export const SUBMIT_VENUE = graphql(`
  mutation SubmitVenue($input: VenueSubmissionInput!) {
    submitVenue(input: $input) {
      ...SubmissionFields
    }
  }
`);

export const MY_HOST_SPOTS_QUERY = graphql(`
  query MyHostSpots {
    myHostSpots {
      id
      name
      address
      latitude
      longitude
      venueType
    }
  }
`);

export const SWITCH_RAIN_PLAN_ON = graphql(`
  mutation SwitchRainPlanOn($eventId: ID!) {
    switchRainPlanOn(eventId: $eventId) {
      id
      status
      rainPlanOn
    }
  }
`);

export const SET_RSVP_ALL_DAYS = graphql(`
  mutation SetRsvpAllDays($eventId: ID!, $going: Boolean!) {
    setRsvpAllDays(eventId: $eventId, going: $going)
  }
`);

export const PLACE_SEARCH_QUERY = graphql(`
  query PlaceSearch($text: String!, $general: Boolean) {
    placeSearch(text: $text, general: $general) {
      label
      latitude
      longitude
    }
  }
`);

export const PLACE_AT_QUERY = graphql(`
  query PlaceAt($latitude: Float!, $longitude: Float!, $general: Boolean) {
    placeAt(latitude: $latitude, longitude: $longitude, general: $general) {
      label
      latitude
      longitude
    }
  }
`);

export const CLAIM_VENUE = graphql(`
  mutation ClaimVenue($venueId: ID!, $input: VenueClaimInput!) {
    claimVenue(venueId: $venueId, input: $input) {
      id
      status
      venue {
        id
        myClaim {
          id
          status
        }
      }
    }
  }
`);

export const REQUEST_TO_PLAY = graphql(`
  mutation RequestToPlay($venueId: ID!, $input: PlayRequestInput!) {
    requestToPlay(venueId: $venueId, input: $input) {
      id
      status
    }
  }
`);

export const APPLY_TO_SLOT = graphql(`
  mutation ApplyToSlot($slotId: ID!, $input: SlotApplicationInput!) {
    applyToSlot(slotId: $slotId, input: $input) {
      ...OpenSlotFields
    }
  }
`);

export const PLAY_REQUEST_FIELDS = graphql(`
  fragment PlayRequestFields on PlayRequest {
    id
    artistName
    genre
    spotifyUrl
    instagram
    message
    preferredDate
    status
    createdAt
    playerName
  }
`);

export const MANAGED_SLOT_FIELDS = graphql(`
  fragment ManagedSlotFields on OpenSlot {
    ...OpenSlotFields
    applications {
      id
      status
      artistName
      spotifyUrl
      instagram
      message
      createdAt
      playerName
    }
  }
`);

/** The venue dashboard: requests, slots and hours. Managers and admins only. */
export const VENUE_DASHBOARD_QUERY = graphql(`
  query VenueDashboard($id: ID!) {
    venue(id: $id) {
      id
      name
      venueType
      handle
      hours
      hoursOverride
      canManage
      playRequests {
        ...PlayRequestFields
      }
      managedSlots {
        ...ManagedSlotFields
      }
    }
  }
`);

export const RESPOND_TO_PLAY_REQUEST = graphql(`
  mutation RespondToPlayRequest($id: ID!, $approve: Boolean!) {
    respondToPlayRequest(id: $id, approve: $approve) {
      ...PlayRequestFields
    }
  }
`);

export const POST_OPEN_SLOT = graphql(`
  mutation PostOpenSlot($venueId: ID!, $input: OpenSlotInput!) {
    postOpenSlot(venueId: $venueId, input: $input) {
      ...ManagedSlotFields
    }
  }
`);

export const CLOSE_OPEN_SLOT = graphql(`
  mutation CloseOpenSlot($id: ID!, $filled: Boolean!) {
    closeOpenSlot(id: $id, filled: $filled) {
      ...ManagedSlotFields
    }
  }
`);

export const ACCEPT_SLOT_APPLICATION = graphql(`
  mutation AcceptSlotApplication($id: ID!) {
    acceptSlotApplication(id: $id) {
      ...ManagedSlotFields
    }
  }
`);

export const DECLINE_SLOT_APPLICATION = graphql(`
  mutation DeclineSlotApplication($id: ID!) {
    declineSlotApplication(id: $id) {
      ...ManagedSlotFields
    }
  }
`);

export const REOPEN_OPEN_SLOT = graphql(`
  mutation ReopenOpenSlot($id: ID!) {
    reopenOpenSlot(id: $id) {
      ...ManagedSlotFields
    }
  }
`);

export const SET_VENUE_HOURS = graphql(`
  mutation SetVenueHours($venueId: ID!, $hours: String) {
    setVenueHours(venueId: $venueId, hours: $hours) {
      id
      hours
      hoursOverride
    }
  }
`);

export const MANAGED_VENUES_QUERY = graphql(`
  query ManagedVenues {
    managedVenues {
      id
      name
      venueType
    }
  }
`);

// Admin

export const ADMIN_QUERY = graphql(`
  query Admin {
    adminStats {
      venues
      events
      players
      rsvps
    }
    pendingVenueSubmissions {
      ...SubmissionFields
    }
    pendingVenueClaims {
      id
      role
      contactName
      contactEmail
      contactPhone
      claimantName
      createdAt
      venue {
        id
        name
        address
        venueType
      }
    }
    pendingEvents {
      ...EventFields
    }
    recentPlayerEvents {
      ...EventFields
    }
    hiddenVenues {
      id
      name
      address
      venueType
    }
    venuesAwaitingRemoval {
      id
    }
    pendingShowReports {
      id
      reason
      note
      createdAt
      reporterName
      event {
        id
        title
        startsAt
      }
    }
    hostsReadyForStamp {
      id
      name
    }
  }
`);

export const REVIEW_SHOW_REPORT = graphql(`
  mutation ReviewShowReport($id: ID!, $uphold: Boolean!, $serious: Boolean) {
    reviewShowReport(id: $id, uphold: $uphold, serious: $serious)
  }
`);

export const GIVE_HOST_STAMP = graphql(`
  mutation GiveHostStamp($userId: ID!) {
    giveHostStamp(userId: $userId)
  }
`);

export const RATE_SHOW = graphql(`
  mutation RateShow($eventId: ID!, $up: Boolean!) {
    rateShow(eventId: $eventId, up: $up)
  }
`);

export const REPORT_SHOW = graphql(`
  mutation ReportShow($eventId: ID!, $reason: String!, $note: String) {
    reportShow(eventId: $eventId, reason: $reason, note: $note)
  }
`);

export const MY_HOST_RECORD_QUERY = graphql(`
  query MyHostRecord {
    myHostRecord {
      level
      goodShows
      people
      ups
      downs
      readyForStamp
    }
  }
`);

export const REVIEW_VENUE_SUBMISSION = graphql(`
  mutation ReviewVenueSubmission(
    $id: ID!
    $approve: Boolean!
    $makeManager: Boolean
    $note: String
  ) {
    reviewVenueSubmission(id: $id, approve: $approve, makeManager: $makeManager, note: $note) {
      id
      status
      venueId
    }
  }
`);

export const REVIEW_VENUE_CLAIM = graphql(`
  mutation ReviewVenueClaim($id: ID!, $approve: Boolean!, $note: String) {
    reviewVenueClaim(id: $id, approve: $approve, note: $note) {
      id
      status
    }
  }
`);

export const APPROVE_EVENT = graphql(`
  mutation ApproveEvent($id: ID!) {
    approveEvent(id: $id) {
      id
      status
    }
  }
`);

export const SET_VENUE_HIDDEN = graphql(`
  mutation SetVenueHidden($venueId: ID!, $hidden: Boolean!) {
    setVenueHidden(venueId: $venueId, hidden: $hidden) {
      id
      hidden
    }
  }
`);

export const VENUE_OWNER_FIELDS = graphql(`
  fragment VenueOwnerFields on Venue {
    owner {
      id
      playerName
      level
      favoriteGenres
      character {
        outfit
      }
    }
    ownerAccount {
      username
      email
      lastActiveAt
    }
    pendingManagerInvite {
      id
      createdAt
      to {
        id
        playerName
      }
      toAccount {
        username
        email
      }
    }
  }
`);

export const ADMIN_VENUE_OWNERS_QUERY = graphql(`
  query AdminVenueOwners($search: String) {
    adminVenueOwners(search: $search) {
      id
      name
      address
      hasManager
      ...VenueOwnerFields
    }
  }
`);

export const VENUES_AWAITING_REMOVAL_QUERY = graphql(`
  query VenuesAwaitingRemoval {
    venuesAwaitingRemoval {
      id
      name
      address
      pendingRemoval {
        requestedAt
        deadline
        overdue
        formerUsername
        formerEmail
        addedByPlayer
      }
      ...VenueOwnerFields
    }
  }
`);

export const KEEP_VENUE = graphql(`
  mutation KeepVenue($venueId: ID!) {
    keepVenue(venueId: $venueId) {
      id
      hidden
    }
  }
`);

export const DELETE_VENUE = graphql(`
  mutation DeleteVenue($venueId: ID!) {
    deleteVenue(venueId: $venueId)
  }
`);

export const INVITE_VENUE_MANAGER = graphql(`
  mutation InviteVenueManager($venueId: ID!, $who: String!) {
    inviteVenueManager(venueId: $venueId, who: $who) {
      id
      hasManager
      ...VenueOwnerFields
    }
  }
`);

export const CANCEL_VENUE_MANAGER_INVITE = graphql(`
  mutation CancelVenueManagerInvite($venueId: ID!) {
    cancelVenueManagerInvite(venueId: $venueId) {
      id
      hasManager
      ...VenueOwnerFields
    }
  }
`);

export const REMOVE_VENUE_MANAGER = graphql(`
  mutation RemoveVenueManager($venueId: ID!) {
    removeVenueManager(venueId: $venueId) {
      id
      hasManager
      managedByMe
      ...VenueOwnerFields
    }
  }
`);

// ---- Inbox ----

export const INBOX_UNREAD_QUERY = graphql(`
  query InboxUnread {
    inboxUnread
    latestNotice {
      id
      kind
      title
      body
      link
      createdAt
    }
  }
`);

export const INBOX_QUERY = graphql(`
  query Inbox {
    inboxUnread
    showRequests {
      id
      title
      startsAt
      doorsAt
      endsAt
      genres
      priceMinCents
      venue {
        id
        name
      }
      organiser {
        id
        playerName
      }
    }
    myLineupInvites {
      id
      artist {
        id
        name
      }
      event {
        id
        title
        startsAt
        priceMinCents
        pwyc
        venue {
          id
          name
        }
      }
    }
    myLineupRequests {
      id
      artist {
        id
        name
        genre
      }
      event {
        id
        title
        startsAt
      }
    }
    friendRequests {
      id
      from {
        id
        playerName
        level
      }
    }
    myVenuePlayRequests {
      ...PlayRequestFields
      venue {
        id
        name
      }
    }
    venueManagerInvites {
      id
      createdAt
      venue {
        id
        name
        address
      }
    }
    notifications {
      id
      kind
      title
      body
      link
      read
      createdAt
    }
  }
`);

export const MARK_INBOX_READ = graphql(`
  mutation MarkInboxRead {
    markInboxRead
  }
`);

export const RESPOND_VENUE_MANAGER_INVITE = graphql(`
  mutation RespondToVenueManagerInvite($id: ID!, $accept: Boolean!) {
    respondToVenueManagerInvite(id: $id, accept: $accept) {
      id
    }
  }
`);

// ---- Friends ----

/** Another player as a friend (or someone you looked up) sees them. */
export const PLAYER_FIELDS = graphql(`
  fragment PlayerFields on Player {
    id
    playerName
    level
    relation
    achievements
    favoriteGenres
    character {
      skin
      hair
      hairColor
      outfit
    }
    equipped {
      hat
      shirt
      pants
      shoes
      accessory
    }
  }
`);

export const FRIENDS_QUERY = graphql(`
  query Friends {
    friends {
      ...PlayerFields
      goingTo {
        id
        title
        startsAt
      }
    }
    friendRequests {
      id
      createdAt
      from {
        ...PlayerFields
      }
    }
    sentFriendRequests {
      id
      createdAt
      to {
        ...PlayerFields
      }
    }
  }
`);

export const PLAYER_BY_FRIEND_CODE = graphql(`
  query PlayerByFriendCode($code: String!) {
    playerByFriendCode(code: $code) {
      ...PlayerFields
    }
  }
`);

export const PLAYER_QUERY = graphql(`
  query Player($id: ID!) {
    player(id: $id) {
      ...PlayerFields
      goingTo {
        ...EventFields
      }
    }
  }
`);

export const SEND_FRIEND_REQUEST = graphql(`
  mutation SendFriendRequest($code: String!) {
    sendFriendRequest(code: $code) {
      ...PlayerFields
    }
  }
`);

export const RESPOND_TO_FRIEND_REQUEST = graphql(`
  mutation RespondToFriendRequest($id: ID!, $accept: Boolean!) {
    respondToFriendRequest(id: $id, accept: $accept)
  }
`);

export const CANCEL_FRIEND_REQUEST = graphql(`
  mutation CancelFriendRequest($id: ID!) {
    cancelFriendRequest(id: $id)
  }
`);

export const REMOVE_FRIEND = graphql(`
  mutation RemoveFriend($playerId: ID!) {
    removeFriend(playerId: $playerId)
  }
`);

// ---- Buskers ----

export const BUSKER_PIN_FIELDS = graphql(`
  fragment BuskerPinFields on BuskerPin {
    id
    kind
    name
    genre
    description
    tipUrl
    latitude
    longitude
    expiresAt
    sightings
    nearPlace
    mine
    spottedByMe
  }
`);

export const BUSKER_PINS_QUERY = graphql(`
  query BuskerPins {
    buskerPins {
      ...BuskerPinFields
    }
  }
`);

export const GO_LIVE = graphql(`
  mutation GoLive($input: PerformingPinInput!) {
    goLive(input: $input) {
      ...BuskerPinFields
    }
  }
`);

export const SPOT_BUSKER = graphql(`
  mutation SpotBusker($input: SpottedPinInput!) {
    spotBusker(input: $input) {
      addedToExisting
      pin {
        ...BuskerPinFields
      }
    }
  }
`);

export const END_BUSKER_PIN = graphql(`
  mutation EndBuskerPin($id: ID!) {
    endBuskerPin(id: $id)
  }
`);

// ---- Artists and lineups ----

export const ARTIST_FIELDS = graphql(`
  fragment ArtistFields on ArtistProfile {
    id
    name
    handle
    genre
    bio
    hidden
    mine
    links {
      spotify
      appleMusic
      bandcamp
      soundcloud
      instagram
      website
    }
  }
`);

export const LINEUP_SLOT_FIELDS = graphql(`
  fragment LineupSlotFields on LineupSlot {
    id
    status
    position
    setStartsAt
    setMinutes
    artist {
      id
      name
      genre
    }
  }
`);

/** A show as its lineup page needs it (the organiser sees the code and who's waiting). */
export const LINEUP_EVENT_FIELDS = graphql(`
  fragment LineupEventFields on Event {
    id
    title
    startsAt
    doorsAt
    endsAt
    priceMinCents
    pwyc
    canManageLineup
    lineupChangesUnsent
    inviteCode
    venue {
      id
      name
    }
    lineup {
      ...LineupSlotFields
    }
    lineupWaiting {
      ...LineupSlotFields
    }
  }
`);

export const MY_ARTIST_PROFILE_QUERY = graphql(`
  query MyArtistProfile {
    myArtistProfile {
      ...ArtistFields
      invites {
        id
        event {
          ...EventFields
        }
      }
      requests {
        id
        event {
          ...EventFields
        }
      }
      upcomingShows {
        ...EventFields
      }
    }
  }
`);

export const ARTIST_PROFILE_QUERY = graphql(`
  query ArtistProfile($id: ID!) {
    artistProfile(id: $id) {
      ...ArtistFields
      followerCount
      followedByMe
      upcomingShows {
        ...EventFields
      }
      pastShows {
        ...EventFields
      }
      pastShowCount
      venuesPlayed {
        venueId
        name
        shows
        lastAt
      }
    }
  }
`);

export const FOLLOW_ARTIST = graphql(`
  mutation FollowArtist($id: ID!) {
    followArtist(id: $id) {
      id
      followerCount
      followedByMe
    }
  }
`);

export const UNFOLLOW_ARTIST = graphql(`
  mutation UnfollowArtist($id: ID!) {
    unfollowArtist(id: $id) {
      id
      followerCount
      followedByMe
    }
  }
`);

/** The bands the signed-in player follows, for the Following page. */
export const FOLLOWED_ARTISTS_QUERY = graphql(`
  query FollowedArtists {
    followedArtists {
      id
      name
      genre
      hidden
      upcomingShows {
        id
        title
        startsAt
        venue {
          id
          name
        }
      }
    }
  }
`);

export const ARTIST_PROFILES_NAMED_QUERY = graphql(`
  query ArtistProfilesNamed($name: String!) {
    artistProfilesNamed(name: $name) {
      id
      name
      genre
    }
  }
`);

export const SEARCH_ARTISTS_QUERY = graphql(`
  query SearchArtists($text: String!) {
    searchArtists(text: $text) {
      id
      name
      genre
      mine
    }
  }
`);

export const LINEUP_QUERY = graphql(`
  query Lineup($id: ID!) {
    event(id: $id) {
      ...LineupEventFields
    }
    myArtistProfile {
      id
    }
  }
`);

export const EVENT_BY_INVITE_CODE_QUERY = graphql(`
  query EventByInviteCode($code: String!) {
    eventByInviteCode(code: $code) {
      ...EventFields
    }
  }
`);

export const HIDDEN_ARTISTS_QUERY = graphql(`
  query HiddenArtists {
    hiddenArtists {
      id
      name
      genre
    }
  }
`);

export const SAVE_ARTIST_PROFILE = graphql(`
  mutation SaveArtistProfile($input: ArtistProfileInput!) {
    saveArtistProfile(input: $input) {
      ...ArtistFields
    }
  }
`);

export const DELETE_ARTIST_PROFILE = graphql(`
  mutation DeleteArtistProfile {
    deleteArtistProfile
  }
`);

export const SET_ARTIST_HIDDEN = graphql(`
  mutation SetArtistHidden($id: ID!, $hidden: Boolean!) {
    setArtistHidden(id: $id, hidden: $hidden) {
      id
      hidden
    }
  }
`);

export const NEW_EVENT_INVITE_CODE = graphql(`
  mutation NewEventInviteCode($eventId: ID!) {
    newEventInviteCode(eventId: $eventId) {
      id
      inviteCode
    }
  }
`);

export const INVITE_TO_LINEUP = graphql(`
  mutation InviteToLineup($eventId: ID!, $artistId: ID!) {
    inviteToLineup(eventId: $eventId, artistId: $artistId) {
      ...LineupEventFields
    }
  }
`);

export const ASK_TO_JOIN_LINEUP = graphql(`
  mutation AskToJoinLineup($code: String!) {
    askToJoinLineup(code: $code) {
      id
      title
    }
  }
`);

export const RESPOND_TO_LINEUP_INVITE = graphql(`
  mutation RespondToLineupInvite($slotId: ID!, $accept: Boolean!) {
    respondToLineupInvite(slotId: $slotId, accept: $accept)
  }
`);

export const REVIEW_LINEUP_REQUEST = graphql(`
  mutation ReviewLineupRequest($slotId: ID!, $approve: Boolean!) {
    reviewLineupRequest(slotId: $slotId, approve: $approve) {
      ...LineupEventFields
    }
  }
`);

export const REMOVE_FROM_LINEUP = graphql(`
  mutation RemoveFromLineup($slotId: ID!) {
    removeFromLineup(slotId: $slotId)
  }
`);

export const MOVE_LINEUP_SLOT = graphql(`
  mutation MoveLineupSlot($slotId: ID!, $earlier: Boolean!) {
    moveLineupSlot(slotId: $slotId, earlier: $earlier) {
      ...LineupEventFields
    }
  }
`);

export const NOTIFY_LINEUP_CHANGE = graphql(`
  mutation NotifyLineupChange($eventId: ID!) {
    notifyLineupChange(eventId: $eventId) {
      ...LineupEventFields
    }
  }
`);

export const SET_LINEUP_SET_TIME = graphql(`
  mutation SetLineupSetTime($slotId: ID!, $startTime: String, $minutes: Int) {
    setLineupSetTime(slotId: $slotId, startTime: $startTime, minutes: $minutes) {
      ...LineupEventFields
    }
  }
`);

export const SEARCH_QUERY = graphql(`
  query Search($text: String, $genre: String) {
    search(text: $text, genre: $genre) {
      venues {
        id
        name
        venueType
        address
      }
      events {
        ...EventFields
      }
      artists {
        id
        name
        genre
        followedByMe
        upcomingShows {
          id
          startsAt
          venue {
            id
            name
          }
        }
      }
    }
  }
`);

export const RESPOND_TO_SHOW_REQUEST = graphql(`
  mutation RespondToShowRequest($id: ID!, $accept: Boolean!) {
    respondToShowRequest(id: $id, accept: $accept) {
      id
      status
      canDecide
    }
  }
`);

export const SHARE_LOCATION_QUERY = graphql(`
  query ShareLocation {
    shareLocation
  }
`);

export const LOCATION_SHARING_QUERY = graphql(`
  query LocationSharing {
    locationSharing {
      on
      until
      audience
      friendIds
      viewers
    }
  }
`);

/** Just the names of your friends, for picking who sees your location. */
export const FRIEND_NAMES_QUERY = graphql(`
  query FriendNames {
    friends {
      id
      playerName
    }
  }
`);

export const SET_SHARE_LOCATION = graphql(`
  mutation SetShareLocation($on: Boolean!, $minutes: Int) {
    setShareLocation(on: $on, minutes: $minutes)
  }
`);

export const SET_LOCATION_AUDIENCE = graphql(`
  mutation SetLocationAudience($audience: LocationAudience!, $friendIds: [ID!]) {
    setLocationAudience(audience: $audience, friendIds: $friendIds)
  }
`);

export const UPDATE_SHARED_LOCATION = graphql(`
  mutation UpdateSharedLocation($latitude: Float!, $longitude: Float!) {
    updateSharedLocation(latitude: $latitude, longitude: $longitude)
  }
`);

export const SHARED_LOCATIONS_QUERY = graphql(`
  query SharedLocations {
    sharedLocations {
      latitude
      longitude
      updatedAt
      player {
        id
        playerName
      }
    }
  }
`);

export const STAT_SHEET_QUERY = graphql(`
  query StatSheet {
    me {
      id
      profile {
        id
        stats {
          since
          gigs
          venues
          hours
          genres {
            genre
            count
          }
          months {
            month
            count
          }
        }
      }
    }
  }
`);

export const PLAYER_STATS_QUERY = graphql(`
  query PlayerStats($id: ID!) {
    player(id: $id) {
      id
      playerName
      stats {
        since
        gigs
        venues
        hours
        genres {
          genre
          count
        }
        months {
          month
          count
        }
      }
    }
  }
`);

export const SUPPORT_REQUEST_FIELDS = graphql(`
  fragment SupportRequestFields on SupportRequest {
    id
    kind
    status
    message
    adminNote
    createdAt
    updatedAt
    venue {
      id
      name
    }
  }
`);

/** The signed-in player's support requests, newest first. */
export const MY_SUPPORT_REQUESTS_QUERY = graphql(`
  query MySupportRequests {
    mySupportRequests {
      ...SupportRequestFields
    }
  }
`);

/** Admins: support requests still waiting, oldest first. */
export const ADMIN_SUPPORT_REQUESTS_QUERY = graphql(`
  query AdminSupportRequests {
    supportRequests {
      ...SupportRequestFields
      from {
        id
        playerName
      }
      fromAccount {
        username
        email
      }
      venue {
        id
        name
        owner {
          id
          playerName
        }
      }
    }
  }
`);

export const SEND_SUPPORT_REQUEST = graphql(`
  mutation SendSupportRequest($kind: SupportRequestKind!, $venueId: ID, $message: String!) {
    sendSupportRequest(kind: $kind, venueId: $venueId, message: $message) {
      ...SupportRequestFields
    }
  }
`);

export const ANSWER_SUPPORT_REQUEST = graphql(`
  mutation AnswerSupportRequest(
    $id: ID!
    $status: SupportRequestStatus!
    $note: String
    $giveVenueBack: Boolean
  ) {
    answerSupportRequest(id: $id, status: $status, note: $note, giveVenueBack: $giveVenueBack) {
      ...SupportRequestFields
    }
  }
`);

/** Just a venue's name, for the Ask for a Review form. */
export const SUPPORT_VENUE_QUERY = graphql(`
  query SupportVenue($id: ID!) {
    venue(id: $id) {
      id
      name
    }
  }
`);

export const JOIN_WAITLIST = graphql(`
  mutation JoinWaitlist($eventId: ID!, $join: Boolean!) {
    joinWaitlist(eventId: $eventId, join: $join)
  }
`);

export const GUEST_LIST_QUERY = graphql(`
  query GuestList($eventId: ID!) {
    guestList(eventId: $eventId) {
      code
      name
      usedAt
    }
  }
`);

export const ADMIT_GUESTS = graphql(`
  mutation AdmitGuests($eventId: ID!, $admits: [AdmitInput!]!) {
    admitGuests(eventId: $eventId, admits: $admits) {
      code
      name
      usedAt
    }
  }
`);

export const HOST_SHOWS_QUERY = graphql(`
  query HostShows($hostId: ID!) {
    hostName(hostId: $hostId)
    hostShows(hostId: $hostId) {
      ...EventFields
    }
  }
`);

export const HANDLE_PROBLEM_QUERY = graphql(`
  query HandleProblem($name: String!) {
    handleProblem(name: $name)
  }
`);

export const LINK_PATH_QUERY = graphql(`
  query LinkPath($text: String!) {
    linkPath(text: $text)
  }
`);

export const MY_HOST_HANDLE_QUERY = graphql(`
  query MyHostHandle {
    myHostHandle {
      name
      canHave
    }
  }
`);

export const SET_HANDLE = graphql(`
  mutation SetHandle($kind: HandleKind!, $id: ID, $name: String) {
    setHandle(kind: $kind, id: $id, name: $name)
  }
`);

/** Admin look-up: one line per venue, show, player or band. */
export const ADMIN_HIT_FIELDS = graphql(`
  fragment AdminHitFields on AdminHit {
    kind
    id
    title
    subtitle
    flags
  }
`);

/** Admin search across venues, shows, players and bands. */
export const ADMIN_SEARCH_QUERY = graphql(`
  query AdminSearch($text: String!) {
    adminSearch(text: $text) {
      venues {
        ...AdminHitFields
      }
      shows {
        ...AdminHitFields
      }
      players {
        ...AdminHitFields
      }
      bands {
        ...AdminHitFields
      }
    }
  }
`);

/** Everything admins can see about one thing. */
export const ADMIN_RECORD_QUERY = graphql(`
  query AdminRecord($kind: String!, $id: ID!) {
    adminRecord(kind: $kind, id: $id) {
      kind
      id
      title
      subtitle
      flags
      publicPath
      hidden
      venueFields {
        name
        address
        phone
        website
        instagram
        latitude
        longitude
      }
      log {
        id
        action
        reason
        by
        at
        changes
        open
      }
      facts {
        label
        value
        link {
          kind
          id
        }
      }
      lists {
        title
        empty
        items {
          ...AdminHitFields
        }
      }
    }
  }
`);

/** Admin page: who's asking (OWNER, HELPER or null). */
export const ADMIN_LEVEL_QUERY = graphql(`
  query AdminLevel {
    adminLevel
  }
`);

/** Flags from helpers waiting for an admin. */
export const ADMIN_OPEN_FLAGS_QUERY = graphql(`
  query AdminOpenFlags {
    adminOpenFlags {
      id
      reason
      by
      at
      path
    }
  }
`);

export const ADMIN_SET_HIDDEN_MUTATION = graphql(`
  mutation AdminSetHidden($kind: String!, $id: ID!, $hidden: Boolean!, $reason: String!) {
    adminSetHidden(kind: $kind, id: $id, hidden: $hidden, reason: $reason)
  }
`);

export const ADMIN_EDIT_VENUE_MUTATION = graphql(`
  mutation AdminEditVenue(
    $id: ID!
    $reason: String!
    $name: String
    $address: String
    $phone: String
    $website: String
    $instagram: String
    $latitude: Float
    $longitude: Float
  ) {
    adminEditVenue(
      id: $id
      reason: $reason
      name: $name
      address: $address
      phone: $phone
      website: $website
      instagram: $instagram
      latitude: $latitude
      longitude: $longitude
    )
  }
`);

export const ADMIN_RENEW_VENUE_MUTATION = graphql(`
  mutation AdminRenewVenue($id: ID!, $reason: String!) {
    adminRenewVenue(id: $id, reason: $reason)
  }
`);

export const ADMIN_FLAG_MUTATION = graphql(`
  mutation AdminFlag($kind: String!, $id: ID!, $note: String!) {
    adminFlag(kind: $kind, id: $id, note: $note)
  }
`);

export const ADMIN_RESOLVE_FLAG_MUTATION = graphql(`
  mutation AdminResolveFlag($id: ID!, $note: String!) {
    adminResolveFlag(id: $id, note: $note)
  }
`);

export const ADMIN_REVEAL_EMAIL_MUTATION = graphql(`
  mutation AdminRevealEmail($userId: ID!, $reason: String!) {
    adminRevealEmail(userId: $userId, reason: $reason)
  }
`);

export const ADMIN_DELETE_MUTATION = graphql(`
  mutation AdminDelete($kind: String!, $id: ID!, $reason: String!) {
    adminDelete(kind: $kind, id: $id, reason: $reason)
  }
`);

export const ADMIN_RESTORE_MUTATION = graphql(`
  mutation AdminRestore($kind: String!, $id: ID!, $reason: String!) {
    adminRestore(kind: $kind, id: $id, reason: $reason)
  }
`);

export const ADMIN_DELETE_FOREVER_MUTATION = graphql(`
  mutation AdminDeleteForever($kind: String!, $id: ID!, $reason: String!) {
    adminDeleteForever(kind: $kind, id: $id, reason: $reason)
  }
`);

export const ADMIN_ADJUST_BALANCE_MUTATION = graphql(`
  mutation AdminAdjustBalance($userId: ID!, $reason: String!, $gems: Boolean!, $amount: Int!) {
    adminAdjustBalance(userId: $userId, reason: $reason, gems: $gems, amount: $amount)
  }
`);

export const ADMIN_SET_HOST_STAMP_MUTATION = graphql(`
  mutation AdminSetHostStamp($userId: ID!, $reason: String!, $on: Boolean!) {
    adminSetHostStamp(userId: $userId, reason: $reason, on: $on)
  }
`);

export const ADMIN_SET_HELPER_MUTATION = graphql(`
  mutation AdminSetHelper($userId: ID!, $reason: String!, $on: Boolean!) {
    adminSetHelper(userId: $userId, reason: $reason, on: $on)
  }
`);

export const ADMIN_SIGN_OUT_EVERYWHERE_MUTATION = graphql(`
  mutation AdminSignOutEverywhere($userId: ID!, $reason: String!) {
    adminSignOutEverywhere(userId: $userId, reason: $reason)
  }
`);

export const ADMIN_SUSPEND_MUTATION = graphql(`
  mutation AdminSuspend($userId: ID!, $reason: String!, $days: Int) {
    adminSuspend(userId: $userId, reason: $reason, days: $days)
  }
`);

export const ADMIN_LIFT_SUSPENSION_MUTATION = graphql(`
  mutation AdminLiftSuspension($userId: ID!, $reason: String!) {
    adminLiftSuspension(userId: $userId, reason: $reason)
  }
`);

export const ADMIN_DASHBOARD_QUERY = graphql(`
  query AdminDashboard {
    adminDashboard {
      waiting {
        label
        value
        path
      }
      week {
        label
        value
      }
      cleanup {
        label
        value
      }
      helpers {
        id
        name
        hides
        flags
      }
      recent {
        id
        action
        reason
        by
        at
        what
        path
      }
    }
  }
`);

export const ADMIN_RESTORE_ACCOUNT_MUTATION = graphql(`
  mutation AdminRestoreAccount($userId: ID!, $reason: String!) {
    adminRestoreAccount(userId: $userId, reason: $reason)
  }
`);
