import React from 'react'
import {FormControl, InputGroup, Form, Row, Col, Card, Container, Button} from 'react-bootstrap'

import ConfigContext from "../ctx"
import {ParsedEdit} from "./common/parsededit"
import * as _ from "lodash-es"

function parseTime(tm) {
	if (tm === "") return Number.NaN;

	let text = tm.trim();
	if (text.includes(":") && text.length == 5) {
		var hour, minute;
		[hour, minute] = text.split(":").map((x) => Number.parseInt(x));

		if (Number.isNaN(hour) || Number.isNaN(minute)) return Number.NaN;

		return hour * 3600000 + minute * 60000;
	}
	else if (text.endsWith("h") || text.endsWith("H") && text.length == 3) {
		return Number.parseInt(text.substr(0, text.length - 1)) * 3600000
	}
	else {
		return Number.NaN;
	}
}

function displayTime(tm) {
	if (Number.isNaN(tm)) return "";
	let hour = Math.floor(tm / 3600000), minute = Math.floor((tm % 3600000) / 60000);

	return hour.toString().padStart(2, "0") + ":" + minute.toString().padStart(2, "0");
}

const screens = [
	"ttc",
	"weather",
	"model",
	"parcels",
	"printer"
];

function ScEntry({data, updateData}) {
	const alwaysOn = !("times" in data) || data["times"] === undefined;

	return <Card className="my-3 p-1">
		<Card.Body>
			<Card.Title>
				<Form.Select value={data.screen.toLowerCase()} onChange={(e) => {updateData(["screen"], e.target.value)}}>
					{screens.map((x) => <option value={x}>{x}</option>)}
				</Form.Select>
			</Card.Title>
			<hr className="hr-darkgray" />
			<Form.Check type="radio" checked={alwaysOn} onChange={(e) => {if (e.target.checked) updateData(["times"], undefined)}} label="always on" />
			<Form.Check type="radio" checked={!alwaysOn} onChange={(e) => {if (e.target.checked) updateData(["times"], {"start": 0, "end": parseTime("23:59")})}} label="time range"/>
			{!alwaysOn && <>
			<div className="d-flex mt-2 gap-1 align-items-center">show from <ParsedEdit className="d-inline-block flex-grow-1 w-auto" parse={parseTime} format={displayTime}
				value={data.times.start} onChange={(v) => updateData(["times", "start"], v)} placeholder="HH:MM" /> to 
			<ParsedEdit className="d-inline-block flex-grow-1 w-auto" parse={parseTime} format={displayTime}
				value={data.times.end} onChange={(v) => updateData(["times", "end"], v)} placeholder="HH:MM" /></div></>}

			<hr className="hr-darkgray" />

			<div className="my-2">
				<Form.Label>duration</Form.Label>
				<ParsedEdit value={data.length} onChange={(v) => updateData(["length"], v)}
					parse={(t) => t.trim() === "" ? NaN : Math.trunc(Number(t) * 1000)} format={(v) => String(v / 1000)} />
			</div>
		</Card.Body>
	</Card>
}

function ScCfgPane() {
	const [cfg, updateCfg] = React.useContext(ConfigContext);

	const entries = _.get(cfg, "sccfg.screens", []);

	const add = (at) => {
		let newe = _.clone(entries);
		newe.splice(at, 0, {
			"screen": "ttc",
			"length": 10000
		});
		updateCfg("sccfg.screens", newe);
	}

	const remove = (at) => {
		updateCfg("sccfg.screens", _.filter(
			entries,
			(_, idx) => idx != at
		));
	}

	return <div>
		<hr className="hr-gray" />
		{entries.map((x, idx) => <div key={idx}>
			<div className="d-flex gap-2 w-100">
				<Button className="flex-grow-1" variant="success" onClick={() => add(idx)}>+</Button>{idx != 0 && <Button className="flex-grow-1" variant="danger" onClick={() => remove(idx-1)}>X</Button>}
			</div>
			<ScEntry data={x} updateData={(path, val) => updateCfg(_.concat(["sccfg", "screens", idx], path), val)} />
		</div>)}
		<div className="d-flex gap-2 w-100"><Button className="flex-grow-1" variant="success" onClick={() => add(entries.length)}>+</Button>{entries.length > 0 && <Button className="flex-grow-1" variant="danger" onClick={() => remove(entries.length-1)}>X</Button>}</div>
	</div>;
}

export default ScCfgPane;

