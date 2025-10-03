let check_count = 0;

const params = JSON.parse(document.currentScript.dataset.params);
console.log('injected params', params);

const episode_timestamps = { intro: -1, outro: -1 };
var slider_intro_skip_added = false;
var slider_outro_skip_added = false;
var inactivity_counter = 0;
var last_vid_click_at = Date.now();

function player_exists() {
    return new Promise(resolve => {
        setTimeout(() => {
            const dock_btn = document.getElementsByClassName("jw-dock-button")[0];
            console.log(dock_btn);
            resolve(typeof dock_btn !== "undefined");
        }, 100);
    });
}

function add_prev_button(player) {
    console.log('adding buttons');
    player.addButton(
        params.svg_folder + 'backward-step.svg',
        'Previous',
        function () {
            if (player.getPlaylistIndex() === 0) {
                // If the user is at the first video in the playlist, loop around to the last video
                player.playlistItem(Math.max(0, player.getPlaylist().length - 1));
            }
            else {
                // Otherwise, go to the previous video in the playlist
                player.playlistItem(Math.max(0, player.getPlaylistIndex() - 1));
            }
        },
        'previous',
        'jw-icon-prev'
    );
}

function add_autoskip_button(player) {
    player.addButton(
        params.svg_folder + (params.as_btn_state ? 'toggle-on.svg' : 'toggle-off.svg'),
        'Autoskip',
        function () {
            // var btn_new_state = Math.abs(params.as_btn_state - 1);
            const as_btn = document.querySelector(".jw-icon-autoskip div.jw-dock-image");
            console.log(as_btn);
            if (params.as_btn_state === 0) {
                chrome.runtime.sendMessage(params.ext_id, { action: 'set_as_btn_state', value: 1 });
                params.as_btn_state = 1;
                console.log('changing as_btn state to 1');
                as_btn.style.backgroundImage = 'url(' + params.svg_folder + 'toggle-on.svg)';
            }
            else {
                chrome.runtime.sendMessage(params.ext_id, { action: 'set_as_btn_state', value: 0 });
                params.as_btn_state = 0;
                console.log('changing as_btn state to 0');
                as_btn.style.backgroundImage = 'url(' + params.svg_folder + 'toggle-off.svg)';
            }
        },
        'autoskip',
        'jw-icon-autoskip'
    );
}

function add_sleep_button(player) {
    const timer_map = {
        0: 'off',
        30: '30',
        60: '60',
        90: '90'
    };
    const sleep_int_str = timer_map[params.sleep_int]
    player.addButton(
        `${params.svg_folder}digital-${sleep_int_str}.svg`,
        'Pause timer (m)',
        function () {
            const sleep_btn = document.querySelector(".jw-icon-sleep div.jw-dock-image");
            const next_sleep_int = (params.sleep_int + 30) % 120;
            const next_sleep_int_str = timer_map[next_sleep_int];
            params.sleep_int = next_sleep_int;
            chrome.runtime.sendMessage(params.ext_id, { action: 'set_sleep_int', value: next_sleep_int });
            sleep_btn.style.backgroundImage = `url(${params.svg_folder}digital-${next_sleep_int_str}.svg)`;
        },
        'sleep',
        'jw-icon-sleep'
    );
}

function normalize_episode_data(ep_title_str) {
    const re_title = /[\w\s]+(?= Season )(\d+)(?= Episode )(\d+)/;
    const re_season = /(?<= Season )\d+$/;
    const re_episode = /(?<= Episode )\d+$/;

    let trimmed_str = ep_title_str.replace(/(?<=Episode \d+)\s.*/g, '');
    let episode = re_episode.exec(trimmed_str);
    if (episode !== null) {
        episode = episode[0]
    };

    trimmed_str = trimmed_str.replace(/ Episode \d+$/g, '');
    let season = re_season.exec(trimmed_str);
    if (season !== null) {
        season = season[0]
    }; //considering adding else clause to not return null

    let title = trimmed_str.replace(/ Season \d+$/g, '');

    return { title: title, season: season, episode: episode }
}

function mutation_callback(mutations, observer) {
    for (const mutation of mutations) {
        if (mutation.type === "childList") {
            for (const node of mutation.addedNodes) {
                let data_text = node.textContent;
                //split data into title, season, episode
                let data_norm = normalize_episode_data(data_text);
                console.log(data_norm);
                //send message to the background script
                //handle response
                episode_timestamps.intro = -1;
                episode_timestamps.outro = -1;
                slider_intro_skip_added = false;
                slider_outro_skip_added = false;
                chrome.runtime.sendMessage(
                    params.ext_id,
                    { action: 'timestamp_request', value: data_norm, },
                    (response) => {
                        console.log('receiving response: ', response);
                        // add_intro_skip_area_to_slider(response.intro);
                        episode_timestamps.intro = response.intro;
                        episode_timestamps.outro = response.outro;
                    }
                );
            }
        }
    }

}

function add_intro_skip_area_to_slider(ts, dur) {
    //check timestamp values
    if (ts < 0) {
        return
    }
    //calculate percentage base on media duration
    let el = document.querySelector('div.jw-slider-time div.jw-rail.jw-reset');
    console.log(ts, dur);
    let p1 = Math.ceil(ts * 100 / dur);
    let p2 = Math.floor((ts + 90) * 100 / dur);
    setTimeout(() => {
        console.log('setting intro points to : ', p1, p2);
    }, 5000);
    let intro_css = `linear-gradient(to right, transparent 0%, transparent ${p1}%, #8bd9ef ${p1}%, #8bd9ef, #8bd9ef ${p2}%, transparent ${p2}%, transparent 100%)`;
    el.style.background = intro_css;
    //select div and apply css
}

function add_skip_area_to_slider(dur) {
    //check timestamp values
    const ts1 = episode_timestamps.intro;
    const ts2 = episode_timestamps.outro;
    //calculate percentage base on media duration
    const el = document.querySelector('div.jw-slider-time div.jw-rail.jw-reset');
    const el_bg_color = window.getComputedStyle(el).getPropertyValue('background-color');
    console.log(el_bg_color);
    console.log(ts1, dur);
    if (ts1 !== undefined) {
        let p1 = Math.ceil(ts1 * 1000 / dur) / 10;
        let p2 = Math.floor((ts1 + 90) * 1000 / dur) / 10;
        var intro_css = `${el_bg_color} ${p1}%, #8bd9ef ${p1}%, #8bd9ef ${p2}%, ${el_bg_color} ${p2}%,`
    } else {
        console.log('Failed to add intro skip area to the slider: no intro timestamp given')
        var intro_css = ''
    }
    console.log(ts2, dur);
    if (ts2 !== undefined) {
        let p3 = Math.ceil(ts2 * 1000 / dur) / 10;
        let p4 = Math.max(Math.floor((ts2 + 90) * 1000 / dur), 1000) / 10;
        var outro_css = `${el_bg_color} ${p3}%, #8bd9ef ${p3}%, #8bd9ef ${p4}%, ${el_bg_color} ${p4}%,`
    } else {
        console.log('Failed to add outro skip area to the slider: no outro timestamp given')
        var outro_css = ''
    }
    if (intro_css.length + outro_css.length > 0) {
        let skip_area_css = `${el_bg_color} linear-gradient(to right, ${el_bg_color} 0%, ${intro_css} ${outro_css} ${el_bg_color} 100%`;
        el.style.background = skip_area_css;
        //select div and apply css
    }
}

function runUntilTrue() {
    player_exists().then(result => {
        if (result || check_count > 49) {
            console.log("jw controls loaded... or not");

            const config = { childList: true };
            observer = new MutationObserver(mutation_callback);
            observer.observe(document.querySelector('div#the_title'), config);

            const player = window.jwplayer('my-video');
            add_sleep_button(player);
            add_autoskip_button(player);
            add_prev_button(player);

            // player.on('displayClick', function (event) {
            //     console.log('player ready: ', event, episode_timestamps);
            //     inactivity_counter = 0
            // });

            const video_container = document.querySelector('div#my-video');
            video_container.addEventListener('click', () => {last_vid_click_at = Date.now(); console.log(last_vid_click_at)})
    
            player.on('time', function (event) {
                if (!slider_intro_skip_added && (episode_timestamps.intro >= 0 || episode_timestamps.outro >= 0)) {
                    add_skip_area_to_slider(event.duration);
                    slider_intro_skip_added = true;
                    slider_outro_skip_added = true;
                }
                if (params.as_btn_state === 1) {
                    if (episode_timestamps.intro >= 0 && event.position > episode_timestamps.intro && event.position < episode_timestamps.intro + 88) {
                        player.seek(episode_timestamps.intro + 89)
                    } else if (episode_timestamps.outro >= 0 && event.position > episode_timestamps.outro && event.position < episode_timestamps.outro + 88) {
                        player.seek(episode_timestamps.outro + 89)
                    }
                }
                if (params.sleep_int > 0) {
                    if (last_vid_click_at + params.sleep_int * 1000 * 60 < Date.now()) {
                        // console.log(params.sleep_int * 1000 + last_vid_click_at, params.sleep_int, last_vid_click_at, Date.now());
                        player.pause();
                    }
                }
                // console.log('Player started playing!');
                // console.log(event); // Provides details on why playback started
            });
        } else {
            // If false, call itself again after a delay
            // console.log("jw controls not loaded");
            check_count++;
            runUntilTrue();
        }
    });
}

runUntilTrue();