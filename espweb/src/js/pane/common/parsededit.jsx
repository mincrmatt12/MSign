import React from 'react'
import {Form} from 'react-bootstrap'

// "text" form control but where the numbers are formatted via format(n), and parsed in through
// parse(text). NaN is ignored from parse and keeps the existing value around but lets you keep
// editing it via internal state.
function ParsedEdit({value, parse, format = String, onChange, ...props}) {
	const display = (v) => v === undefined || v === null || Number.isNaN(v) ? "" : format(v);

	const [text, setText] = React.useState(display(value));
	const [lastValue, setLastValue] = React.useState(value);
	if (!Object.is(value, lastValue)) {
		setLastValue(value);
		setText(display(value));
	}

	const parsed = parse(text);
	return <Form.Control type="text" {...props} value={text} isInvalid={Number.isNaN(parsed)} onChange={(e) => {
		// force invalid input (via e.g. steppers with number type) to avoid updating value
		const v = e.target.validity.badInput ? NaN : parse(e.target.value);
		setText(e.target.value);
		if (Number.isNaN(v)) return;
		setLastValue(v);
		onChange(v);
	}} />;
}

const emptyOr = (conv) => (text) => text.trim() === "" ? undefined : conv(text);

function FloatEdit(props) {
	return <ParsedEdit parse={emptyOr(Number)} {...props} />;
}

function IntEdit(props) {
	return <ParsedEdit parse={emptyOr((t) => Number.isInteger(Number(t)) ? Number(t) : NaN)} {...props} />;
}

export {ParsedEdit, FloatEdit, IntEdit};
