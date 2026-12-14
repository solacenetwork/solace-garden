import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { consumeFlashMessages } from '../services/flashMessages.js';
import { Alert } from './Alert.jsx';

export function FlashMessage() {
	const { path } = useLocation();
	return <DestinationMessages key={path} path={path} />;
}

function DestinationMessages({ path }) {
	const [messages, setMessages] = useState([]);
	useEffect(() => {
		const batch = consumeFlashMessages(path);
		if (batch.length) setMessages(batch);
	}, [path]);

	// The batch is immutable. Each Alert owns its dismissal.
	return messages.map((message, index) => <Alert key={index} {...message} />);
}
