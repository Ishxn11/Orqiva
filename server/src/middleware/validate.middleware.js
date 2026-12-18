export function validate({ body, params, query } = {}) {
    return (req, res, next) => {
        const errors = [];

        if (params) {
            const parsed = params.safeParse(req.params);
            if (!parsed.success) {
                errors.push(...formatIssues(parsed.error.issues, "params"));
            }
        }

        if (query) {
            const parsed = query.safeParse(req.query);
            if (!parsed.success) {
                errors.push(...formatIssues(parsed.error.issues, "query"));
            }
        }

        if (body) {
            const parsed = body.safeParse(req.body ?? {});
            if (!parsed.success) {
                errors.push(...formatIssues(parsed.error.issues, "body"));
            } else {
                // Strips any unexpected keys (prevents mass assignment)
                req.body = parsed.data;
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                message: errors[0].message,
                errors
            });
        }

        return next();
    };
}

function formatIssues(issues, location) {
    return issues.map((issue) => ({
        location,
        field: issue.path.join(".") || location,
        message: issue.message
    }));
}
