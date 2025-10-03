async function get_storage_params(keys) {
    const params = await chrome.storage.local.get(keys);
    console.log('get func: ', params);
    return params
}

function inject_script(script) {
    console.log('inject func: ', script.dataset.params);
    (document.head || document.documentElement).appendChild(script);
}

function get_show_name() {
    const title_el = document.querySelector('div#the_title');
    console.log('title element: ', title_el);
    let title = title_el.textContent.split('Season ');
    if (title.length > 2) {
        title = title.slice(0,-1).join('Season').trim()
    }
    return title_el.textContent
}

async function fetch_timestamps(show_name) {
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
                    typeId
                }
            }
        }
    }`;
    const h = { "X-Client-ID": "UcnBcpHsbeKcgDat8QgTWwROC0jHeQDF" };
    console.log({
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...h
        });
        console.log(JSON.stringify({
            query: q
        }));
    await fetch(url, {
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
            console.log('GraphQL Response:', data);
            // Process your data here
        })
        .catch(error => {
            console.error('Error fetching GraphQL data:', error);
        });
}

async function main() {
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('inj.js');
    const img_url = chrome.runtime.getURL('assets/fonts/');
    const ext_id = chrome.runtime.id;
    const params = await get_storage_params(['as_btn_state', 'sleep_int'])
    console.log('main func: ', params);
    // const show_name = get_show_name();
    // const show_ts = await fetch_timestamps(show_name);
    // console.log('timestamps: ', show_ts);
    s.dataset.params = JSON.stringify({ svg_folder: img_url, ext_id: ext_id, ...params });
    inject_script(s);
    console.log('script injected');
}

main();
// let player = window.jwplayer('my-video');
// player.addButton(
//             'img/checkmark.png',
//             'Previous',
//             function() {
//                 if (player.getPlaylistIndex() === 0) {
//                     // If the user is at the first video in the playlist, loop around to the last video
//                     player.playlistItem( Math.max(0, player.getPlaylist().length - 1) );
//                 }
//                 else {
//                     // Otherwise, go to the previous video in the playlist
//                     player.playlistItem( Math.max(0, player.getPlaylistIndex() - 1) ); 
//                 }
//             },
//             'previous',
//             'jw-icon-prev'
//         );