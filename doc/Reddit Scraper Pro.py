from apify_client import ApifyClient

# Initialize the ApifyClient with your API token
client = ApifyClient("YOUR_APIFY_TOKEN_HERE")

# Prepare the Actor input
run_input = {
    "startUrls": [{ "url": "https://www.reddit.com/r/generativeAI/comments/1l64st7/have_we_reached_a_point_where_aigenerated_video/" }],
    "crawlCommentsPerPost": True,
    "fastMode": True,
    "searchTerms": [],
    "searchPosts": True,
    "searchComments": False,
    "searchCommunities": False,
    "searchSort": "new",
    "withinCommunity": "",
    "searchTime": "all",
    "includeNSFW": False,
    "maxPostsCount": 10,
    "maxCommentsCount": 10,
    "maxCommentsPerPost": 10,
    "maxCommunitiesCount": 2,
    "proxy": {
        "useApifyProxy": True,
        "apifyProxyGroups": ["RESIDENTIAL"],
    },
}

# Run the Actor and wait for it to finish
run = client.actor("3XedXIRBcjfKrnsDJ").call(run_input=run_input)

# Fetch and print Actor results from the run's dataset (if there are any)
for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(item)