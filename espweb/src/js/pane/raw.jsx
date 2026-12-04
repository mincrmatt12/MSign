import React from 'react'
import {FormControl, Form, Row, Col, Card, Container, Button, Alert} from 'react-bootstrap'

import ConfigContext from '../ctx';
import * as _ from 'lodash-es';

function RawPane() {
	const [cfg, updateCfg] = React.useContext(ConfigContext);

	const [current, setCurrent] = React.useState(JSON.stringify(cfg, undefined, 4));

	let isValid = true;
	try {
		JSON.parse(current);
	}
	catch (e) {
		isValid = false;
	}

	return <div>
		<Alert variant="warning">messing with this can corrupt your config; be careful!</Alert>
		<p>raw config json</p>
		<Form.Control as="textarea"
			value={current}
			style={{minHeight: "200px"}}
			onChange={(e) => {
				setCurrent(e.target.value);
				try {
					updateCfg("*", JSON.parse(e.target.value));
				}
				catch (e) {}
			}}
			isInvalid={
				!isValid && "invalid json, not saving"
			}
		/>
	</div>;
}

export default RawPane;
