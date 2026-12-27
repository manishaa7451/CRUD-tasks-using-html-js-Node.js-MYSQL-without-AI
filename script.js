async function validateForm(event) {
    if (event) {
        event.preventDefault();
    }

    const userdata = {
        firstname: document.getElementById("FIRSTNAME").value,
        lastname: document.getElementById("LASTNAME").value,
        email: document.getElementById("emailID").value,
        password: document.getElementById("password").value,
    };

    console.log("Registration form submitted:", {
        firstname: userdata.firstname,
        lastname: userdata.lastname,
        email: userdata.email,
    });

    try {
        const response = await fetch('/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(userdata),
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Registration failed');
        }

        alert(result.message);
        document.getElementById("regID").reset();
    } catch (error) {
        alert(error.message);
    }

    return false;
}
