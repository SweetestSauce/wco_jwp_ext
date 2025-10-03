chrome.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') {
        chrome.storage.local.set({
            as_btn_state: 0,
            sleep_int: 0
        });
    }
});

chrome.runtime.onMessageExternal.addListener(
    async function (request, sender, sendResponse) {
        if (request.action === 'set_as_btn_state') {
            console.log('setting as_btn_state to ' + request.value);
            chrome.storage.local.set({ as_btn_state: request.value });
        } else if (request.action === 'set_sleep_int') {
            console.log('setting sleep_int to ' + request.value);
            chrome.storage.local.set({ sleep_int: request.value });
        } else if (request.action === 'timestamp_request') {
            //global var to set inside the fetching function
            // var response_arr = [];
            console.log('making request');
            let response_arr = await fetch_episodes(request.value.title);
            console.log(response_arr);

            let timestamps = {};
            const type_map = {'Intro': 'intro', 'Credits': 'outro'};
            for (ep of response_arr) {
                if (ep.number == request.value.episode) {
                    for (ts of ep.timestamps) {
                        if (Object.keys(type_map).includes(ts.type.name)) {
                            timestamps[type_map[ts.type.name]] = ts.at;
                        }
                    }
                }
            }
            console.log(timestamps);
            if (Object.keys(timestamps).length === 0) {
                sendResponse({error: 404});
            } else {
                sendResponse(timestamps)
            }
        }
    }
);

async function fetch_episodes(show_name) {
    const url = 'https://api.anime-skip.com/graphql';
    const q = `{
        searchShows(search: \"${show_name}\") {
            id
            name
            originalName
            episodes {
                id
                name
                season
                number
                timestamps {
                    at
                    type {
                        name
                    }
                }
            }
        }
    }`;
    const h = { "X-Client-ID": "UcnBcpHsbeKcgDat8QgTWwROC0jHeQDF" };
    return fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...h
        },
        body: JSON.stringify({
            query: q
        }),
    })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            return data.data.searchShows[0].episodes;
        })
        .catch(error => {
            console.error('Error fetching GraphQL data:', error);
        });
}