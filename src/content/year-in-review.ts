// Jan 1 through Dec 19, 2026, inclusive. The final day may be partial.
// Each X series shows cumulative follows minus unfollows through the end
// of each month, with December ending on the export date.
export const yearInReview = {
  personalX: {
    impressions: 726_002,
    engagements: 23_725,
    netFollows: 1_987,
    monthlyNetFollows: [112, 291, 380, 517, 652, 814, 910, 1051, 1387, 1661, 1878, 1987],
  },
  bnbX: {
    impressions: 405_360,
    engagements: 6_567,
    netFollows: 1_529,
    monthlyNetFollows: [0, 144, 234, 339, 461, 524, 741, 948, 1308, 1429, 1482, 1529],
  },
  linkedin: {
    impressions: 98_231,
    interactions: 3_274,
    // LinkedIn provides new followers only, before any unfollows.
    newFollowers: 1_927,
    monthlyNewFollowers: [59, 122, 227, 301, 554, 721, 941, 1224, 1322, 1621, 1839, 1927],
  },
} as const;
