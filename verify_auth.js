
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://iojwvvuoculsovksgjir.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlvand2dnVvY3Vsc292a3NnamlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0MzY1ODcsImV4cCI6MjA4NjAxMjU4N30.s_rsjxvHl5IIjt_xTZi1yID3rGXQmBG3QN4XPy1mffs'

const supabase = createClient(supabaseUrl, supabaseKey)

async function testAuth() {
    console.log('Testing Authentication...')

    const email = 'info@lasak.in'
    const password = 'password123'

    // 1. Try Sign In
    console.log(`Attempting Sign In for ${email}...`)
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
    })

    if (error) {
        console.error('Sign In Failed:', error.message)

        // 2. If Sign In failed, create user
        console.log(`Attempting Sign Up for ${email}...`)
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
            email,
            password,
        })

        if (signUpError) {
            console.error('Sign Up Failed:', signUpError.message)
        } else {
            console.log('Sign Up Successful!', signUpData)
            if (signUpData.session) {
                console.log('Session created immediately.')
            } else {
                console.log('User created, but confirmation email may be required.')
            }
        }

    } else {
        console.log('Sign In Successful!')
        console.log('User ID:', data.user.id)
        console.log('Session:', data.session ? 'Active' : 'None')
    }
}

testAuth()
