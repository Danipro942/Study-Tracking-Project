import React, { useState } from 'react';

type Props = {
}

const Camera = ({ }: Props) => {
    // 1. Track if the video has successfully connected
    const [isLoaded, setIsLoaded] = useState(false);

    // 2. Track how many times we've tried to connect
    const [retryCount, setRetryCount] = useState(0);

    const [mountTime] = useState(Date.now());

    // By adding '?t=123' to the end of the URL, we trick the browser into trying a 
    // "fresh" connection instead of remembering the previous failure.
    const videoSrc = `http://127.0.0.1:5001/video_feed?t=${retryCount}&retry=${mountTime}`;

    // 3. If the connection fails, wait 1 second and increase the retry count
    const handleError = () => {
        setIsLoaded(false);
        setTimeout(() => {
            setRetryCount((prevCount) => prevCount + 1);
        }, 1000);
    };
    console.log('Retry count:', retryCount);

    return (
        <div style={{ width: '100%', height: '100%', position: 'relative', backgroundColor: '#1e1e1e' }}>

            {/* Show this text while the camera is warming up */}
            {!isLoaded && (
                <div style={{
                    position: 'absolute',
                    top: '50%', left: '50%',
                    transform: 'translate(-50%, -50%)',
                    color: 'white',
                    fontFamily: 'sans-serif'
                }}>
                    Waking up AI Camera...
                </div>
            )}

            {/* The actual video feed */}

            <img
                src={videoSrc}
                alt="AI Feed"
                onLoad={() => setIsLoaded(true)} // Success! Hide the loading text
                onError={handleError}            // Failed! Trigger the retry loop
                style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: isLoaded ? 'block' : 'none' // Keep image hidden until it works
                }}
            />
        </div>
    )
}

export default Camera;